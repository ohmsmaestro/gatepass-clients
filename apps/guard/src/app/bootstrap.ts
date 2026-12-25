import {
  setDeviceRevokedListener,
  setDeviceToken,
  setGuardSessionEndedListener,
  setGuardToken,
} from "../data/api/guardApi";
import { openGateDatabaseWithKey } from "../data/db/gateDatabaseHandle";
import { metaRepository } from "../data/repositories/metaRepository";
import { sessionRepository } from "../data/repositories/sessionRepository";
import { setClockOffset } from "../services/clock/trustedClock";
import { deviceKeyStore } from "../services/crypto/deviceKeys";
import { wipeRevokedDevice } from "../services/enrolment/wipeDevice";
import { clearGuardSessionLocally } from "../services/session/guardSession";
import { refreshLockout } from "../services/session/lockoutService";
import { useDeviceStore } from "../state/deviceStore";
import { useGuardSessionStore } from "../state/guardSessionStore";

/**
 * Start-up order: open keys → open database → migrate → hydrate stores.
 * The app state (`appState.ts`) is derived from the stores afterwards.
 *
 * Rejects when an enrolled phone cannot open its database; the app then
 * shows an error instead of a half-opened gate. The sync engine, the
 * foreground service and the realtime handlers start here once they exist
 * (GRD-118, GRD-121, GRD-122).
 */
export async function bootstrap(): Promise<void> {
  setDeviceRevokedListener(() => {
    void wipeRevokedDevice();
  });
  setGuardSessionEndedListener(() => {
    void clearGuardSessionLocally();
  });

  const deviceSecrets = await deviceKeyStore.readDeviceSecrets();
  if (deviceSecrets === null) {
    useDeviceStore.getState().update({ status: "unenrolled" });
    return;
  }

  setDeviceToken(deviceSecrets.deviceToken);
  await openGateDatabaseWithKey(deviceSecrets.databaseKey);
  setClockOffset(metaRepository.get("clock_offset_ms") ?? 0);
  await refreshLockout();

  const session = sessionRepository.current();
  if (session !== null) {
    setGuardToken(await deviceKeyStore.readGuardToken());
    useGuardSessionStore.getState().setSession(session);
  }

  useDeviceStore.getState().update({
    status: "enrolled",
    deviceId: metaRepository.get("device_id"),
    estate: metaRepository.get("estate"),
    gate: metaRepository.get("gate"),
    lastSyncAt: metaRepository.get("last_sync_at"),
  });
}
