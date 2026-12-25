import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { lockoutRepository } from "../../data/repositories/lockoutRepository";
import {
  type LockoutState,
  adoptServerLock,
  adoptServerTriesLeft,
  registerCorrectPin,
  registerFailedAttempt,
  resolveLockout,
  triesLeft,
} from "../../domain/pin/lockout";
import { useLockoutStore } from "../../state/lockoutStore";
import { readClock, serverTimeToWallMilliseconds } from "../clock/trustedClock";

/**
 * The device-wide PIN lock (SYSTEM_DESIGN section 5, GRD-135). The
 * `lockout` row is the truth; the store only feeds the screens.
 *
 * A lock reached offline stays `reported = 0` in its row until the heartbeat
 * sends it in `lockouts[]` (GRD-122).
 */

/** Used only while no database is open (design preview before enrolment). */
let unsavedLockoutState: LockoutState | null = null;

function readLockoutState(): LockoutState {
  return getGateDatabase() === null && unsavedLockoutState !== null
    ? unsavedLockoutState
    : lockoutRepository.read();
}

async function saveAndPublish(lockoutState: LockoutState): Promise<boolean> {
  const { lockoutState: currentState, remainingMilliseconds } = resolveLockout(
    lockoutState,
    readClock(),
  );
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    unsavedLockoutState = currentState;
  } else {
    await gateDatabase.transaction((transaction) =>
      lockoutRepository.write(transaction, currentState),
    );
  }
  const isLocked = remainingMilliseconds > 0;
  useLockoutStore.getState().update({
    triesLeft: triesLeft(currentState),
    lockedUntilMilliseconds: isLocked
      ? Date.now() + remainingMilliseconds
      : null,
    lockDurationSeconds: isLocked
      ? (currentState.lock?.durationSeconds ?? null)
      : null,
  });
  return isLocked;
}

/**
 * Reads the lock again against the clock: at start-up, when the countdown
 * reaches zero and before a PIN is judged. Resolves `true` while locked.
 */
export function refreshLockout(): Promise<boolean> {
  return saveAndPublish(readLockoutState());
}

/** A wrong PIN judged on the phone. Resolves `true` when it locked the phone. */
export function recordFailedPinAttempt(): Promise<boolean> {
  return saveAndPublish(registerFailedAttempt(readLockoutState(), readClock()));
}

/** `GUARD_PIN_INVALID`: the platform's count of tries wins. */
export function adoptPlatformTriesLeft(
  platformTriesLeft: number,
): Promise<boolean> {
  return saveAndPublish(
    adoptServerTriesLeft(readLockoutState(), platformTriesLeft, readClock()),
  );
}

/** `DEVICE_LOCKED`: the lock runs until the platform's `lockedUntil`. */
export function adoptPlatformLock(
  lockedUntil: string | undefined,
): Promise<boolean> {
  const clock = readClock();
  const untilWallMilliseconds =
    lockedUntil === undefined || Number.isNaN(Date.parse(lockedUntil))
      ? clock.wallMilliseconds
      : serverTimeToWallMilliseconds(lockedUntil);
  return saveAndPublish(
    adoptServerLock(readLockoutState(), untilWallMilliseconds, clock),
  );
}

/** A correct PIN clears the tries and the lock level. */
export function recordCorrectPin(): Promise<boolean> {
  return saveAndPublish(registerCorrectPin(readLockoutState()));
}
