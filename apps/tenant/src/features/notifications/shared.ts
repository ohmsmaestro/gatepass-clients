/**
 * Notifications: push handling and health, and the notification preferences.
 *
 * The part of the feature's public surface that is not a screen: hooks,
 * services, models and small components other features use. This file
 * imports no screen, so importing it never pulls the feature's screens (and
 * through them other features) into a require cycle. Other features import
 * from here; `index.ts` holds the route registrations for the navigator.
 */
export { PushBanner } from "./push/PushBanner";
export { PushHealthBanner } from "./push/PushHealthBanner";
export { unregisterPush } from "./push/pushRegistration";
export { usePushHandling } from "./push/usePushHandling";
export { usePushHealth } from "./push/usePushHealth";
export {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from "./hooks/useNotificationPreferences";
export type { NotificationPreferences } from "./api/notificationPreferencesApi";
