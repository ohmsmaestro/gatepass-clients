/**
 * Main, Offline, UnitSwitcherSheet and the home cards (16, 30).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { HomeTab } from "./screens/HomeTab";
import { NoHome } from "./screens/NoHome";
import { UnitSwitcherSheet } from "./screens/UnitSwitcherSheet";

/** Route name → screen, for the routes this feature has built. */
export { decideWalkIn } from "./api/homeApi";
export { useHome } from "./hooks/useHome";

export const homeScreens = {
  Home: HomeTab,
  UnitSwitcherSheet,
  NoHome,
} as const;
