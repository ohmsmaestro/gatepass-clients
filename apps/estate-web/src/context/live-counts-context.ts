import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createContainer } from "unstated-next";
import type { NavigationCounts } from "@/api/interfaces/overview";
import { getNavigationCountsApi } from "@/api/overview";
import AuthContext from "./auth-context";
import CacheContext from "./cache-context";
import RealtimeContext from "./realtime-context";

/** The emergency alert open on the estate now, for the banner (EST-FR-021). */
export type ActiveEmergency = NonNullable<NavigationCounts["activeEmergency"]>;

/** Counts shown as sidebar badges, on the notifications bell and on sign-out. */
export interface LiveCounts {
  openIncidents: number;
  uncoveredShifts: number;
  pendingLandlordInvites: number;
  unreadNotifications: number;
}

/** The counts as they are held: with the open emergency alert, if any. */
interface LiveCountsSnapshot extends LiveCounts {
  /** `null` when no emergency alert is open. */
  activeEmergency: ActiveEmergency | null;
}

/** The counts and a way to read them again after a change made here. */
export interface LiveCountsState extends LiveCountsSnapshot {
  /**
   * The counts of this estate were read at least once. Until then an
   * absent emergency alert means "not known yet", not "none".
   */
  hasLoadedCounts: boolean;
  /** Reads the counts again, e.g. after a landlord invite is sent or cancelled. */
  refreshLiveCounts: () => void;
}

const NO_COUNTS: LiveCountsSnapshot = {
  openIncidents: 0,
  uncoveredShifts: 0,
  pendingLandlordInvites: 0,
  unreadNotifications: 0,
  activeEmergency: null,
};

/**
 * Realtime events that move a count without carrying the new counts.
 * `counts.updated` is one of them: it only names its `cause`.
 */
const COUNT_HINT_EVENTS: readonly string[] = [
  "counts.updated",
  "incident.raised",
  "incident.updated",
  "incident.closed",
  "sos.raised",
  // Someone acknowledged the alert: the open emergency may have changed.
  "sos.recipient_updated",
  "roster.gap",
  "landlord.joined",
  // The member's own inbox grew: the unread count on the bell moves.
  "notification.created",
];
const COUNT_TAGS = ["counts"] as const;
/** Hints that arrive together are answered by one read. */
const HINT_SETTLE_MILLISECONDS = 400;

/** A count the platform leaves out (the role lacks its area) is zero. */
function liveCountsFrom(
  navigationCounts: NavigationCounts,
): LiveCountsSnapshot {
  return {
    openIncidents: navigationCounts.openIncidents ?? 0,
    uncoveredShifts: navigationCounts.rosterGaps ?? 0,
    pendingLandlordInvites: navigationCounts.landlordInvites ?? 0,
    unreadNotifications: navigationCounts.unreadNotifications,
    activeEmergency: navigationCounts.activeEmergency ?? null,
  };
}

/**
 * Badge counts of the active estate. They are read from
 * `GET /estate/nav-counts` when the console opens and again whenever the
 * tab is shown. The realtime connection keeps them current in between:
 * `counts.updated` and every incident, emergency-alert (`sos.raised`,
 * `sos.recipient_updated`), roster or landlord event ask for a fresh read, and so do `notification.created`, every reconnect and an
 * `invalidate("counts")` on the cache. Until the counts arrive, or
 * when they cannot be read, every count is zero and the badges stay hidden.
 */
function useLiveCountsState(): LiveCountsState {
  const { membership } = AuthContext.useContainer();
  const { subscribe, subscribeToResync } = RealtimeContext.useContainer();
  const { subscribe: subscribeToTags } = CacheContext.useContainer();
  const activeEstateId = membership?.estateId;
  const hintTimer = useRef<number>();
  const [liveCounts, setLiveCounts] = useState<LiveCountsSnapshot>(NO_COUNTS);
  const [hasLoadedCounts, setHasLoadedCounts] = useState(false);

  const loadLiveCounts = useCallback(async () => {
    const [navigationCounts, error] = await getNavigationCountsApi();
    if (error) {
      return;
    }
    setLiveCounts(liveCountsFrom(navigationCounts));
    setHasLoadedCounts(true);
  }, []);

  useEffect(() => {
    if (!activeEstateId) {
      return undefined;
    }
    setLiveCounts(NO_COUNTS);
    setHasLoadedCounts(false);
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

  useEffect(() => {
    const unsubscribeFromEvents = subscribe((liveFeedEvent) => {
      if (COUNT_HINT_EVENTS.includes(liveFeedEvent.type)) {
        window.clearTimeout(hintTimer.current);
        hintTimer.current = window.setTimeout(
          () => void loadLiveCounts(),
          HINT_SETTLE_MILLISECONDS,
        );
      }
    });
    const unsubscribeFromResync = subscribeToResync(
      () => void loadLiveCounts(),
    );
    return () => {
      window.clearTimeout(hintTimer.current);
      unsubscribeFromEvents();
      unsubscribeFromResync();
    };
  }, [subscribe, subscribeToResync, loadLiveCounts]);

  useEffect(
    () => subscribeToTags(COUNT_TAGS, () => void loadLiveCounts()),
    [subscribeToTags, loadLiveCounts],
  );

  const refreshLiveCounts = useCallback(() => {
    void loadLiveCounts();
  }, [loadLiveCounts]);

  return useMemo(
    () => ({ ...liveCounts, hasLoadedCounts, refreshLiveCounts }),
    [liveCounts, hasLoadedCounts, refreshLiveCounts],
  );
}

const LiveCountsContext = createContainer(useLiveCountsState);

export default LiveCountsContext;
