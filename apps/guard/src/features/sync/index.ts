/**
 * GuardSync (94). The chip and the status hook live in `ui/gate/SyncChip`
 * and `services/sync/useSyncStatus`.
 *
 * Screen files are named after the design files and route names equal the
 * file base names (GuardScan.tsx ↔ GuardScan.dc.html).
 */
import { GuardSync } from "./screens/GuardSync";

/** Route name → screen, for the routes this feature has built. */
export const syncScreens = { GuardSync } as const;
