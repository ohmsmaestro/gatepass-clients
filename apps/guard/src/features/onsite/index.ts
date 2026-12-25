/**
 * GuardOnSite, GuardCheckOut (88–89).
 *
 * Screen files are named after the design files and route names equal the
 * file base names (GuardScan.tsx ↔ GuardScan.dc.html).
 */
import { GuardCheckOut } from "./screens/GuardCheckOut";
import { GuardOnSite } from "./screens/GuardOnSite";

/** Route name → screen, for the routes this feature has built. */
export const onsiteScreens = { GuardOnSite, GuardCheckOut } as const;
