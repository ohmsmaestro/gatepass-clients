/**
 * Main, Offline, UnitSwitcherSheet and the home cards (16, 30).
 *
 * The feature's route registrations, for the navigator and the app shell.
 * Hooks, services and models for other features are in `shared.ts`; nothing
 * imports from the folders below.
 */
import { HomeTab } from "./screens/HomeTab";
import { NoHome } from "./screens/NoHome";
import { UnitSwitcherSheet } from "./screens/UnitSwitcherSheet";

/** Route name → screen, for the routes this feature has built. */
export const homeScreens = {
  Home: HomeTab,
  UnitSwitcherSheet,
  NoHome,
} as const;
