/**
 * Notifications (29), NotificationSettings (57) and the push plumbing
 * (registration, channels, handlers, router).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { NotificationSettings } from "./screens/NotificationSettings";
import { Notifications } from "./screens/Notifications";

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

/** Route name → screen, for the routes this feature has built. */
export const notificationsScreens = {
  Notifications,
  NotificationSettings,
} as const;
