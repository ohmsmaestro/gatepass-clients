/**
 * Passes: the device pass key, offline pass creation and sync, and the pass list hook.
 *
 * The part of the feature's public surface that is not a screen: hooks,
 * services, models and small components other features use. This file
 * imports no screen, so importing it never pulls the feature's screens (and
 * through them other features) into a require cycle. Other features import
 * from here; `index.ts` holds the route registrations for the navigator.
 */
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
