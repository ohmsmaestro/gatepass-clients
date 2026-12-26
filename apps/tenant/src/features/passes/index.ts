/**
 * Passes, PassesEmpty, NewPass, WhenSheet, PassShare, PassDetail,
 * PassRevoked (17–23), the device pass key and the offline signer, queue
 * and sync. StaffPass, EventPass, EventGuestList,
 * EventLive (24–26) and HostRequestSheet (27).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { EventGuestList } from "./screens/EventGuestList";
import { EventLive } from "./screens/EventLive";
import { EventPass } from "./screens/EventPass";
import { HostRequestSheet } from "./screens/HostRequestSheet";
import { NewPass } from "./screens/NewPass";
import { PassDetail } from "./screens/PassDetail";
import { Passes } from "./screens/Passes";
import { PassRevoked } from "./screens/PassRevoked";
import { PassShare } from "./screens/PassShare";
import { StaffPass } from "./screens/StaffPass";
import { WhenSheet } from "./screens/WhenSheet";

export { noteGateAccess } from "./offline/offlinePassCreation";
export { usePasses } from "./hooks/usePasses";
export { useDevicePassKeyRegistration } from "./hooks/useDevicePassKeyRegistration";
export { RejectedPassRow } from "./components/RejectedPassRow";
export {
  topUpOfflinePassMaterial,
  uploadOfflinePassQueue,
  useOfflinePassSync,
} from "./hooks/useOfflinePassSync";
export {
  ensureDevicePassKey,
  prepareDevicePassKey,
} from "./offline/devicePassKey";
export {
  IS_OFFLINE_PASS_CREATION_AVAILABLE,
  destroyOfflinePassMaterial,
  forgetOfflinePasses,
  removeOfflinePass,
  useOfflinePassQueue,
} from "./offline/offlinePassCreation";

/** Route name → screen, for the routes this feature has built. */
export const passesScreens = {
  Passes,
  NewPass,
  WhenSheet,
  PassShare,
  PassDetail,
  PassCancelled: PassRevoked,
  StaffPass,
  EventPass,
  EventGuestList,
  EventLive,
  HostRequestSheet,
} as const;
