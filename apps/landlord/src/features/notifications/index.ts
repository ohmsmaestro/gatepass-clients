import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { NotificationSettingsScreen } from "./screens/NotificationSettingsScreen";
import { NotificationsScreen } from "./screens/NotificationsScreen";

/**
 * Notifications inbox and notification settings (136, 143).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const notificationsScreens: Partial<
  Record<LandlordRouteName, ComponentType>
> = {
  Notifications: NotificationsScreen,
  NotificationSettings: NotificationSettingsScreen,
};
