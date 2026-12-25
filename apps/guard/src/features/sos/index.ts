/**
 * Screens 92 and 93, and SosIncoming (not designed): raising an emergency
 * alert, following it, and receiving another gate's.
 */
import { GuardSOS } from "./screens/GuardSOS";
import { GuardSOSSent } from "./screens/GuardSOSSent";
import { SosIncoming } from "./screens/SosIncoming";

/** Route name → screen, for the routes this feature has built. */
export const sosScreens = {
  GuardSOS,
  GuardSOSSent,
  SosIncoming,
} as const;
