import { setDeviceToken, setGuardToken } from "../../data/api/guardApi";
import { destroyGateDatabase } from "../../data/db/gateDatabaseHandle";
import { MAXIMUM_PIN_TRIES } from "../../domain/pin/lockout";
import { useDeviceStore } from "../../state/deviceStore";
import { useGuardSessionStore } from "../../state/guardSessionStore";
import { useLockoutStore } from "../../state/lockoutStore";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { stopGateEngine } from "../engine/gateEngine";
import { uploadOutboxBeforeWipe } from "../sync/syncEngine";
import { discardBufferedTelemetry } from "../telemetry/telemetry";

/**
 * Deletes everything this enrolment left on the phone: the database, the
 * wrapped keys and both tokens (SYSTEM_DESIGN section 3, "Wipe").
 *
 * Re-linking and a revoked phone both end here; the one last upload of the
 * outbox happens before, in `wipeRevokedDevice`.
 */
export async function eraseEnrolment(): Promise<void> {
  stopGateEngine();
  discardBufferedTelemetry();
  setGuardToken(null);
  setDeviceToken(null);
  await destroyGateDatabase().catch(() => undefined);
  await deviceKeyStore.wipeAll();
  useGuardSessionStore.getState().setSession(null);
  useLockoutStore.getState().update({
    triesLeft: MAXIMUM_PIN_TRIES,
    lockedUntilMilliseconds: null,
    lockDurationSeconds: null,
  });
}

let revokedWipeInProgress: Promise<void> | null = null;

/**
 * `DEVICE_REVOKED`: one last upload of the outbox (the platform quarantines
 * it for the security lead), then the wipe, then 67 with the note that the
 * phone is no longer linked. Calls while a wipe runs share it.
 */
export function wipeRevokedDevice(): Promise<void> {
  revokedWipeInProgress ??= runRevokedWipe().finally(() => {
    revokedWipeInProgress = null;
  });
  return revokedWipeInProgress;
}

async function runRevokedWipe(): Promise<void> {
  await uploadOutboxBeforeWipe();
  await eraseEnrolment();
  useDeviceStore.getState().update({
    status: "unenrolled",
    deviceId: null,
    estate: null,
    gate: null,
    lastSyncAt: null,
    connectivity: "unknown",
    wasRevoked: true,
  });
}
