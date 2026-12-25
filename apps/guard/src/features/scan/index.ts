/**
 * GuardScan: viewfinder, code entry, stats strip (74).
 *
 * Screen files are named after the design files and route names equal the
 * file base names (GuardScan.tsx ↔ GuardScan.dc.html).
 */
import { GuardScan } from "./screens/GuardScan";

/** Route name → screen, for the routes this feature has built. */
export const scanScreens = { GuardScan } as const;
