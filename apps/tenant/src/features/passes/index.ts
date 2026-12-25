/**
 * Passes, PassesEmpty, NewPass, WhenSheet, PassShare, PassDetail,
 * PassRevoked (17–23), the device pass key and the offline signer, queue
 * and sync. StaffPass, EventPass, EventGuestList and
 * EventLive (24–26) are not built yet.
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { NewPass } from "./screens/NewPass";
import { PassDetail } from "./screens/PassDetail";
import { Passes } from "./screens/Passes";
import { PassRevoked } from "./screens/PassRevoked";
import { PassShare } from "./screens/PassShare";
import { WhenSheet } from "./screens/WhenSheet";

export { useDevicePassKeyRegistration } from "./hooks/useDevicePassKeyRegistration";
export { RejectedPassRow } from "./components/RejectedPassRow";
export { useOfflinePassSync } from "./hooks/useOfflinePassSync";
export {
  ensureDevicePassKey,
  prepareDevicePassKey,
} from "./offline/devicePassKey";
export {
  IS_OFFLINE_PASS_CREATION_AVAILABLE,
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
} as const;
