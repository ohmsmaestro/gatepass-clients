import { create } from "zustand";
import type { LandlordTarget } from "../../navigation/targets";

/** Main-app routes a set-up screen can ask for before the main app is mounted. */
export type PendingMainRoute = "AddProperty";

interface PendingNavigationState {
  /**
   * Set by "Add your first property" on 110 · Payout account saved
   * (PayoutAdded.dc.html): the main app opens the route once it is mounted.
   */
  pendingRoute: PendingMainRoute | null;
  requestRoute: (routeName: PendingMainRoute) => void;
  /** Reads the request and clears it. */
  takeRequestedRoute: () => PendingMainRoute | null;
  /**
   * A push tap or a `gatepass://landlord/…` link that arrived before the
   * main app was mounted (cold start, signed out, locked): it is opened
   * after the gate (SYSTEM_DESIGN section 9).
   */
  pendingTarget: LandlordTarget | null;
  holdTarget: (target: LandlordTarget) => void;
  /** Reads the held target and clears it. */
  takeTarget: () => LandlordTarget | null;
}

/** Navigation that has to wait for a navigator that is not mounted yet. */
export const usePendingNavigationStore = create<PendingNavigationState>()(
  (setState, getState) => ({
    pendingRoute: null,
    pendingTarget: null,
    holdTarget(target) {
      setState({ pendingTarget: target });
    },
    takeTarget() {
      const heldTarget = getState().pendingTarget;
      if (heldTarget !== null) {
        setState({ pendingTarget: null });
      }
      return heldTarget;
    },
    requestRoute(routeName) {
      setState({ pendingRoute: routeName });
    },
    takeRequestedRoute() {
      const requestedRoute = getState().pendingRoute;
      if (requestedRoute !== null) {
        setState({ pendingRoute: null });
      }
      return requestedRoute;
    },
  }),
);
