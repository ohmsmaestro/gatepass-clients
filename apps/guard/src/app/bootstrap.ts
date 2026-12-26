import {
  setAppUpdateRequiredListener,
  setDeviceRevokedListener,
  setDeviceToken,
  setFailedCallListener,
  setGuardSessionEndedListener,
  setGuardToken,
  setGuardTokenRenewer,
} from "../data/api/guardApi";
import { openGateDatabaseWithKey } from "../data/db/gateDatabaseHandle";
import { GateMigrationError } from "../data/db/migrationError";
import { metaRepository } from "../data/repositories/metaRepository";
import { sessionRepository } from "../data/repositories/sessionRepository";
import { isClockInDoubt, restoreClock } from "../services/clock/trustedClock";
import { deviceKeyStore } from "../services/crypto/deviceKeys";
import { restoreVerdictHaptics } from "../services/display/verdictHaptics";
import { wipeRevokedDevice } from "../services/enrolment/wipeDevice";
import {
  clearGuardSessionLocally,
  ensureGuardToken,
  renewExpiredGuardToken,
} from "../services/session/guardSession";
import { refreshLockout } from "../services/session/lockoutService";
import { startGateEngine } from "../services/engine/gateEngine";
import { setGuardTokenProvider } from "../services/sync/syncEngine";
import {
  installCrashReporting,
  reportError,
} from "../services/telemetry/crashReporter";
import { logFailedCall } from "../services/telemetry/telemetry";
import { rollBackUpdateAfterFailedMigration } from "../services/updates/migrationRollback";
import { useAppUpdateStore } from "../state/appUpdateStore";
import { useDeviceStore } from "../state/deviceStore";
import { useGuardSessionStore } from "../state/guardSessionStore";

/**
 * Start-up order: open keys → open database → migrate → hydrate stores.
 * The app state (`appState.ts`) is derived from the stores afterwards.
 *
 * Rejects when an enrolled phone cannot open its database; the app then
 * shows an error instead of a half-opened gate. A migration that fails on
 * a downloaded update rolls the update back instead (`migrationRollback`). The gate engine (sync,
 * realtime with its push fallback, visit timers, battery watch) starts
 * here; the native foreground service joins it once it exists (GRD-122).
 */
export async function bootstrap(): Promise<void> {
  installCrashReporting();
  // The `traceId` of every failed call goes to the local log (GRD-116).
  setFailedCallListener(logFailedCall);
  // `426 APP_UPDATE_REQUIRED`: the gate keeps working; 70 and 94 say so.
  setAppUpdateRequiredListener((update) => {
    if (update === null) {
      useAppUpdateStore.getState().clear();
    } else {
      useAppUpdateStore.getState().setUpdateRequired(update.updateUrl);
    }
  });
  setDeviceRevokedListener(() => {
    void wipeRevokedDevice();
  });
  setGuardSessionEndedListener(() => {
    void clearGuardSessionLocally();
  });
  // An expired guard token is renewed, not treated as a sign-out (GRD-116).
  setGuardTokenRenewer(renewExpiredGuardToken);
  setGuardTokenProvider(ensureGuardToken);

  const deviceSecrets = await deviceKeyStore.readDeviceSecrets();
  if (deviceSecrets === null) {
    useDeviceStore.getState().update({ status: "unenrolled" });
    return;
  }

  setDeviceToken(deviceSecrets.deviceToken);
  try {
    await openGateDatabaseWithKey(deviceSecrets.databaseKey);
  } catch (thrownValue) {
    // A database that cannot be opened or migrated: reported, then the
    // error screen (guard ARCHITECTURE section 7).
    reportError(thrownValue, "bootstrap");
    if (
      thrownValue instanceof GateMigrationError &&
      (await rollBackUpdateAfterFailedMigration(thrownValue))
    ) {
      // The update that brought the failing migration is being rolled back
      // (GRD-187): nothing is drawn while the older bundle is relaunched.
      return new Promise<void>(() => undefined);
    }
    throw thrownValue;
  }
  restoreClock({
    offsetMilliseconds: metaRepository.get("clock_offset_ms") ?? 0,
    wasInDoubt: metaRepository.get("clock_doubt") ?? false,
    lastWallMilliseconds: metaRepository.get("last_wall_ms"),
  });
  await refreshLockout();
  restoreVerdictHaptics();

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
    isClockInDoubt: isClockInDoubt(),
  });
  startGateEngine(() => {
    void wipeRevokedDevice();
  });
}
