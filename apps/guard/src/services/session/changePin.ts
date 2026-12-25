import { guardApi } from "../../data/api/guardApi";
import { guardRepository } from "../../data/repositories/guardRepository";
import { sessionRepository } from "../../data/repositories/sessionRepository";
import { toAppError } from "../../lib/errors";
import { useDeviceStore } from "../../state/deviceStore";
import { useLockoutStore } from "../../state/lockoutStore";
import { verifyPinAgainstVerifier } from "../crypto/argon2";
import { syncGuardDirectory } from "../sync/guardDirectorySync";
import {
  adoptPlatformLock,
  adoptPlatformTriesLeft,
  recordCorrectPin,
  recordFailedPinAttempt,
  refreshLockout,
} from "./lockoutService";

export type CurrentPinOutcome =
  | { kind: "correct" }
  | { kind: "wrong"; triesLeft: number }
  | { kind: "locked" }
  /** No verifier on the phone: the platform judges the PIN at step 2. */
  | { kind: "unknown" };

/**
 * Step 1 of 97: the current PIN against the cached verifier. A wrong PIN
 * counts toward the device lock, as at sign-in.
 */
export async function verifyCurrentPin(
  pin: string,
): Promise<CurrentPinOutcome> {
  if (await refreshLockout()) {
    return { kind: "locked" };
  }
  const guardId = sessionRepository.current()?.guardId ?? null;
  const pinVerifier =
    guardId === null
      ? null
      : (guardRepository.byId(guardId)?.pinVerifier ?? null);
  if (pinVerifier === null) {
    return { kind: "unknown" };
  }
  if (await verifyPinAgainstVerifier(pin, pinVerifier)) {
    await recordCorrectPin();
    return { kind: "correct" };
  }
  return (await recordFailedPinAttempt())
    ? { kind: "locked" }
    : { kind: "wrong", triesLeft: useLockoutStore.getState().triesLeft };
}

export type ChangePinOutcome =
  | { kind: "changed" }
  | { kind: "weak" }
  | { kind: "wrongCurrent"; triesLeft: number }
  | { kind: "locked" }
  | { kind: "offline" }
  | { kind: "failed"; message: string };

/**
 * "Save new PIN": `PUT /guard/me/pin`. Online only. On success the guard
 * directory is synced so the phone's verifier is the new PIN's.
 */
export async function changeShiftPin(
  currentPin: string,
  newPin: string,
): Promise<ChangePinOutcome> {
  try {
    await guardApi.changePin(currentPin, newPin);
  } catch (thrownValue) {
    const error = toAppError(thrownValue);
    if (error.isNetworkError) {
      useDeviceStore.getState().update({ connectivity: "offline" });
      return { kind: "offline" };
    }
    switch (error.code) {
      case "PIN_WEAK":
        return { kind: "weak" };
      case "GUARD_PIN_INVALID": {
        const platformTriesLeft = error.numberDetail("triesLeft");
        const isLocked =
          platformTriesLeft === undefined
            ? await recordFailedPinAttempt()
            : await adoptPlatformTriesLeft(platformTriesLeft);
        return isLocked
          ? { kind: "locked" }
          : {
              kind: "wrongCurrent",
              triesLeft: useLockoutStore.getState().triesLeft,
            };
      }
      case "DEVICE_LOCKED":
        await adoptPlatformLock(error.textDetail("lockedUntil"));
        return { kind: "locked" };
      default:
        return { kind: "failed", message: error.message };
    }
  }
  useDeviceStore.getState().update({ connectivity: "online" });
  await syncGuardDirectory().catch(() => undefined);
  return { kind: "changed" };
}
