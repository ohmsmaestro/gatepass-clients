/**
 * Gate: walk-in request hooks and wording, and the visit log hook.
 *
 * The part of the feature's public surface that is not a screen: hooks,
 * services, models and small components other features use. This file
 * imports no screen, so importing it never pulls the feature's screens (and
 * through them other features) into a require cycle. Other features import
 * from here; `index.ts` holds the route registrations for the navigator.
 */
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
