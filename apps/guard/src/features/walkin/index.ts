/**
 * Screens 84–87: the visitor without a pass, the call to the resident, no
 * answer and the turned-away record.
 */
import { GuardCalling } from "./screens/GuardCalling";
import { GuardNoAnswer } from "./screens/GuardNoAnswer";
import { GuardWalkIn } from "./screens/GuardWalkIn";
import { GuardWalkInDeclined } from "./screens/GuardWalkInDeclined";

/** Route name → screen, for the routes this feature has built. */
export const walkinScreens = {
  GuardWalkIn,
  GuardCalling,
  GuardNoAnswer,
  GuardWalkInDeclined,
} as const;
