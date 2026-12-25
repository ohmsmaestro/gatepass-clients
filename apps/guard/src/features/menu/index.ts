/**
 * GuardMenu, GuardShiftLog, GuardChangePin, GuardHandover, GuardShiftEnded (95–99).
 *
 * Screen files are named after the design files and route names equal the
 * file base names (GuardScan.tsx ↔ GuardScan.dc.html). ConfirmDialog is the
 * shared two-answer sheet (not designed).
 */
import { ConfirmDialog } from "./screens/ConfirmDialog";
import { GuardChangePin } from "./screens/GuardChangePin";
import { GuardHandover } from "./screens/GuardHandover";
import { GuardMenu } from "./screens/GuardMenu";
import { GuardShiftEnded } from "./screens/GuardShiftEnded";
import { GuardShiftLog } from "./screens/GuardShiftLog";

/** Route name → screen, for the routes this feature has built. */
export const menuScreens = {
  GuardMenu,
  GuardShiftLog,
  GuardChangePin,
  GuardHandover,
  GuardShiftEnded,
  ConfirmDialog,
} as const;
