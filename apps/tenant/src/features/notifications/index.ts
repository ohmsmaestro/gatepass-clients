/**
 * Notifications (29), NotificationSettings (57) and the push plumbing
 * (registration, channels, handlers, router).
 *
 * The feature's route registrations, for the navigator and the app shell.
 * Hooks, services and models for other features are in `shared.ts`; nothing
 * imports from the folders below.
 */
import { NotificationSettings } from "./screens/NotificationSettings";
import { Notifications } from "./screens/Notifications";

/** Route name → screen, for the routes this feature has built. */
export const notificationsScreens = {
  Notifications,
  NotificationSettings,
} as const;
