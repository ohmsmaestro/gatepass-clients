/**
 * GuardActivate, FirstSync, GuardSetupCode, GuardWelcome, GuardPinSet (67–69).
 *
 * Screen files are named after the design files and route names equal the
 * file base names (GuardScan.tsx ↔ GuardScan.dc.html).
 *
 * Public surface of the feature: route registrations only. Other features
 * import from here, never from the folders below.
 */
import { FirstSync } from "./screens/FirstSync";
import { GuardActivate } from "./screens/GuardActivate";
import { GuardPinSet } from "./screens/GuardPinSet";
import { GuardSetupCode } from "./screens/GuardSetupCode";
import { GuardWelcome } from "./screens/GuardWelcome";

/** Route name → screen, for the routes this feature has built. */
export const setupScreens = {
  GuardActivate,
  FirstSync,
  GuardSetupCode,
  GuardWelcome,
  GuardPinSet,
} as const;
