import { useCallback, useEffect, useMemo, useState } from "react";
import { createContainer } from "unstated-next";
import type { NavigationCounts } from "@/api/interfaces/overview";
import { getNavigationCountsApi } from "@/api/overview";
import AuthContext from "./auth-context";

/** Counts shown as sidebar badges, on the notifications bell and on sign-out. */
export interface LiveCounts {
  openIncidents: number;
  uncoveredShifts: number;
  pendingLandlordInvites: number;
  unreadNotifications: number;
}

/** The counts and a way to read them again after a change made here. */
export interface LiveCountsState extends LiveCounts {
  /** Reads the counts again, e.g. after a landlord invite is sent or cancelled. */
  refreshLiveCounts: () => void;
}

const NO_COUNTS: LiveCounts = {
  openIncidents: 0,
  uncoveredShifts: 0,
  pendingLandlordInvites: 0,
  unreadNotifications: 0,
};

/** A count the platform leaves out (the role lacks its area) is zero. */
function liveCountsFrom(navigationCounts: NavigationCounts): LiveCounts {
  return {
    openIncidents: navigationCounts.openIncidents ?? 0,
    uncoveredShifts: navigationCounts.rosterGaps ?? 0,
    pendingLandlordInvites: navigationCounts.landlordInvites ?? 0,
    unreadNotifications: navigationCounts.unreadNotifications,
  };
}

/**
 * Badge counts of the active estate. They are read from
 * `GET /estate/nav-counts` when the console opens and again whenever the
 * tab is shown; the realtime connection will keep them current once it
 * exists. Until the counts arrive, or when they cannot be read, every count
 * is zero and the badges stay hidden.
 */
function useLiveCountsState(): LiveCountsState {
  const { membership } = AuthContext.useContainer();
  const activeEstateId = membership?.estateId;
  const [liveCounts, setLiveCounts] = useState<LiveCounts>(NO_COUNTS);

  const loadLiveCounts = useCallback(async () => {
    const [navigationCounts, error] = await getNavigationCountsApi();
    if (error) {
      return;
    }
    setLiveCounts(liveCountsFrom(navigationCounts));
  }, []);

  useEffect(() => {
    if (!activeEstateId) {
      return undefined;
    }
    setLiveCounts(NO_COUNTS);
    void loadLiveCounts();

    function reloadWhenShown() {
      if (document.visibilityState === "visible") {
        void loadLiveCounts();
      }
    }
    document.addEventListener("visibilitychange", reloadWhenShown);
    return () =>
      document.removeEventListener("visibilitychange", reloadWhenShown);
  }, [activeEstateId, loadLiveCounts]);

  const refreshLiveCounts = useCallback(() => {
    void loadLiveCounts();
  }, [loadLiveCounts]);

  return useMemo(
    () => ({ ...liveCounts, refreshLiveCounts }),
    [liveCounts, refreshLiveCounts],
  );
}

const LiveCountsContext = createContainer(useLiveCountsState);

export default LiveCountsContext;
