import { create } from "zustand";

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
}

/** Navigation that has to wait for a navigator that is not mounted yet. */
export const usePendingNavigationStore = create<PendingNavigationState>()(
  (setState, getState) => ({
    pendingRoute: null,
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
