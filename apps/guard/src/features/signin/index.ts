/**
 * GuardLogin, GuardLoginPin, GuardPinReset, GuardLocked, GuardShiftStart (70–73).
 *
 * Screen files are named after the design files and route names equal the
 * file base names (GuardScan.tsx ↔ GuardScan.dc.html).
 *
 * Public surface of the feature: route registrations only. Other features
 * import from here, never from the folders below.
 */
import { GuardLocked } from "./screens/GuardLocked";
import { GuardLogin } from "./screens/GuardLogin";
import { GuardLoginPin } from "./screens/GuardLoginPin";
import { GuardPinReset } from "./screens/GuardPinReset";
import { GuardShiftStart } from "./screens/GuardShiftStart";

/** Route name → screen, for the routes this feature has built. */
export const signinScreens = {
  GuardLogin,
  GuardLoginPin,
  GuardPinReset,
  GuardLocked,
  GuardShiftStart,
} as const;
