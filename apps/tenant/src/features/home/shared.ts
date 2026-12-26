/**
 * Home: the home query and the walk-in answer call.
 *
 * The part of the feature's public surface that is not a screen: hooks,
 * services, models and small components other features use. This file
 * imports no screen, so importing it never pulls the feature's screens (and
 * through them other features) into a require cycle. Other features import
 * from here; `index.ts` holds the route registrations for the navigator.
 */
export { decideWalkIn } from "./api/homeApi";
export { useHome } from "./hooks/useHome";
