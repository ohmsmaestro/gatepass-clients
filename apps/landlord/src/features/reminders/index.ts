import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { RemindersSavedScreen } from "./screens/RemindersSavedScreen";
import { RemindersScreen } from "./screens/RemindersScreen";

/**
 * Automatic reminders and the saved schedule (126–127).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const remindersScreens: Partial<
  Record<LandlordRouteName, ComponentType>
> = {
  Reminders: RemindersScreen,
  RemindersSaved: RemindersSavedScreen,
};
