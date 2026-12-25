import { setDeviceToken, setGuardToken } from "../../data/api/guardApi";
import { destroyGateDatabase } from "../../data/db/gateDatabaseHandle";
import { MAXIMUM_PIN_TRIES } from "../../domain/pin/lockout";
import { useDeviceStore } from "../../state/deviceStore";
import { useGuardSessionStore } from "../../state/guardSessionStore";
import { useLockoutStore } from "../../state/lockoutStore";
import { deviceKeyStore } from "../crypto/deviceKeys";

/**
 * Deletes everything this enrolment left on the phone: the database, the
 * wrapped keys and both tokens (SYSTEM_DESIGN section 3, "Wipe").
 *
 * The last outbox upload before a wipe belongs to the sync engine (GRD-131)
 * and is not attempted here.
 */
export async function eraseEnrolment(): Promise<void> {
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

/** `DEVICE_REVOKED`: wipe, then 67 with the note that the phone is no longer linked. */
export async function wipeRevokedDevice(): Promise<void> {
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
