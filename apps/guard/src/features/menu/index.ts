/**
 * GuardMenu, GuardShiftLog, GuardChangePin, GuardHandover, GuardShiftEnded (95–99).
 *
 * Screen files are named after the design files and route names equal the
 * file base names (GuardScan.tsx ↔ GuardScan.dc.html). GuardChangePin (97)
 * is not built yet.
 */
import { GuardHandover } from "./screens/GuardHandover";
import { GuardMenu } from "./screens/GuardMenu";
import { GuardShiftEnded } from "./screens/GuardShiftEnded";
import { GuardShiftLog } from "./screens/GuardShiftLog";

/** Route name → screen, for the routes this feature has built. */
export const menuScreens = {
  GuardMenu,
  GuardShiftLog,
  GuardHandover,
  GuardShiftEnded,
} as const;
