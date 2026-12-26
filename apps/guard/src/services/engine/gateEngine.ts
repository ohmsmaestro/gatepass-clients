import { Image } from "react-native";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { copy } from "../../i18n/en";
import { startClockWatch, stopClockWatch } from "../clock/clockWatch";
import { trustedNow } from "../clock/trustedClock";
import { prepareLocalNotifications } from "../notifications/localNotifications";
import { startPushMessages, stopPushMessages } from "../realtime/pushMessages";
import {
  setDeviceRevokedHandler,
  startRealtime,
  stopRealtime,
} from "../realtime/realtimeService";
import { checkForClosedShift } from "../session/forcedSignOut";
import { resumeSos } from "../sos/sosService";
import {
  onSynced,
  setLongSilenceWipeHandler,
  startSyncEngine,
  stopSyncEngine,
} from "../sync/syncEngine";
import {
  startBatteryWatch,
  stopBatteryWatch,
} from "../telemetry/deviceTelemetry";
import { applyUpdateIfAllowed } from "../updates/otaUpdates";
import {
  rebuildVisitTimers,
  startVisitTimers,
  stopVisitTimers,
} from "../timers/visitTimers";

/**
 * Everything that runs behind the screens of an enrolled gate phone: the
 * sync engine, the realtime connection with its push fallback, the visit
 * timers, the battery watch and an emergency alert that was still open.
 * Started at bootstrap and after enrolment; stopped before a wipe.
 */
let unsubscribeFromSync: (() => void) | null = null;
const prefetchedPhotoUrls = new Set<string>();

/**
 * Staff photos for 79 are fetched while there is signal so that the staff
 * verdict can show the face with none (GRD-147). React Native's image cache
 * keeps them; the URL list comes from the cached staff passes.
 */
function prefetchStaffPhotos(): void {
  for (const photoUrl of gateDesk.staffPhotoUrls(trustedNow())) {
    if (!prefetchedPhotoUrls.has(photoUrl)) {
      prefetchedPhotoUrls.add(photoUrl);
      Image.prefetch(photoUrl).catch(() => {
        prefetchedPhotoUrls.delete(photoUrl);
      });
    }
  }
}

/** Safe to call again. `onDeviceRevoked` runs when realtime or push says so. */
export function startGateEngine(onDeviceRevoked: () => void): void {
  setDeviceRevokedHandler(onDeviceRevoked);
  // Five days without a sync and the platform still refuses the phone.
  setLongSilenceWipeHandler(onDeviceRevoked);
  void prepareLocalNotifications({
    alarms: copy.timers.channelName,
    emergency: copy.sosIncoming.channelName,
  });
  startBatteryWatch();
  startClockWatch();
  startVisitTimers();
  unsubscribeFromSync ??= onSynced(() => {
    void rebuildVisitTimers();
    prefetchStaffPhotos();
    void checkForClosedShift();
    // Only while no guard is signed in (GRD-178; see updatePolicy.ts).
    void applyUpdateIfAllowed();
  });
  resumeSos();
  startSyncEngine();
  startRealtime();
  startPushMessages();
}

export function stopGateEngine(): void {
  stopRealtime();
  stopPushMessages();
  stopVisitTimers();
  stopClockWatch();
  stopBatteryWatch();
  unsubscribeFromSync?.();
  unsubscribeFromSync = null;
  prefetchedPhotoUrls.clear();
  stopSyncEngine();
}
