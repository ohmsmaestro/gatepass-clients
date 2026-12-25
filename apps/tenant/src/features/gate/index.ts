/**
 * Approval (WalkInRequest), HostRequestSheet, VisitLog (27, 28).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { Approval } from "./screens/Approval";
import { VisitLog } from "./screens/VisitLog";

export {
  useServerCountdown,
  useWalkInAnswer,
  useWalkInRequest,
} from "./hooks/useWalkInRequest";
export {
  type WalkInOutcome,
  ANSWERED_ROW_MILLISECONDS,
  announcedSeconds,
  countdownRingFraction,
} from "./model/walkInState";
export { outcomeRowMessage, walkInPurposeWords } from "./model/walkInWords";
export { useVisits } from "./hooks/useVisits";

/** Route name → screen, for the routes this feature has built. */
export const gateScreens = {
  WalkInRequest: Approval,
  VisitLog,
} as const;
