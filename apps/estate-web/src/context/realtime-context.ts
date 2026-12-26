import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createContainer } from "unstated-next";
import { IS_DESIGN_PREVIEW } from "@/api/design-preview";
import {
  type LiveFeedCloseReason,
  type LiveFeedEvent,
  openLiveFeedApi,
} from "@/api/live-feed";
import { getNavigationCountsApi } from "@/api/overview";
import { track } from "@/utils/functions/track";
import AuthContext from "./auth-context";
import CacheContext from "./cache-context";

/**
 * `off`: no stream (design preview, a stream the platform refused, or a
 * platform that does not serve it). `live`: connected, or down for less
 * than five seconds. `reconnecting`: down for longer; pages say so.
 * `offline`: the browser has no network; the stream waits for it.
 */
export type RealtimeConnection = "off" | "live" | "reconnecting" | "offline";

/**
 * What may have changed while the stream was down: invalidated in the
 * cache after every reconnect (estate SYSTEM_DESIGN section 8, EST-016).
 */
const RESYNC_TAGS = [
  "gate",
  "incidents",
  "devices",
  "counts",
  "overview",
  "notifications",
];

export type LiveEventListener = (liveFeedEvent: LiveFeedEvent) => void;

/** Waits between attempts, in seconds; the last one repeats. */
const RETRY_DELAYS_SECONDS = [1, 2, 5, 10, 30];
/** A random share of the wait is added so tabs do not retry in step. */
const RETRY_JITTER_SHARE = 0.3;
/**
 * The server's heartbeat on this stream is every 20 s
 * (`gatepass.realtime.heartbeat-interval`); two missed means a dead
 * stream. The 25 s of EST-016 was written for the 10 s STOMP heartbeat:
 * with a 20 s heartbeat it leaves 5 s of slack, so one late heartbeat
 * would drop a healthy stream and make every page read its data again.
 * Decision (build round 9): this stays at 45 s while the stream is the
 * only transport; it goes to 25 s if the heartbeat goes to 10 s.
 */
const STALL_MILLISECONDS = 45_000;
/** How long a drop stays unmentioned (estate PRD 6.4). */
const RECONNECTING_NOTICE_MILLISECONDS = 5_000;

function retryDelayMilliseconds(attemptNumber: number): number {
  const delaySeconds =
    RETRY_DELAYS_SECONDS[
      Math.min(attemptNumber, RETRY_DELAYS_SECONDS.length - 1)
    ] ?? 30;
  return delaySeconds * 1000 * (1 + Math.random() * RETRY_JITTER_SHARE);
}

/**
 * The console's one realtime connection (EST-016): the server-sent stream
 * `GET /estate/live-feed`, opened while a user is signed in to an estate.
 * It reconnects with backoff (1, 2, 5, 10, 30 s) and `Last-Event-ID`,
 * waits while the browser is offline, and tells its listeners to read
 * their data again after every reconnect, because events older than the
 * server's five-minute buffer are not replayed. It closes on sign-out and
 * on an estate switch (the provider unmounts or the estate changes), and
 * stops for good when the session cannot be refreshed or the platform
 * refuses the stream (`403`). Every console role opens it, Accounts
 * included. Events are hints: listeners refetch or patch what they
 * show; nothing here keeps data.
 */
function useRealtimeState() {
  const { membership } = AuthContext.useContainer();
  const { invalidate } = CacheContext.useContainer();
  const activeEstateId = membership?.estateId;
  const [connection, setConnection] = useState<RealtimeConnection>("off");
  const eventListeners = useRef(new Set<LiveEventListener>());
  const resyncListeners = useRef(new Set<() => void>());

  useEffect(() => {
    if (!activeEstateId || IS_DESIGN_PREVIEW) {
      setConnection("off");
      return undefined;
    }

    let isClosed = false;
    let abortController: AbortController | null = null;
    let retryTimer: number | undefined;
    let stallTimer: number | undefined;
    let noticeTimer: number | undefined;
    let attemptNumber = 0;
    let lastEventId: string | null = null;
    let hasBeenOpen = false;

    function clearTimers() {
      window.clearTimeout(retryTimer);
      window.clearTimeout(stallTimer);
      window.clearTimeout(noticeTimer);
    }

    function watchForStall() {
      window.clearTimeout(stallTimer);
      stallTimer = window.setTimeout(() => {
        // No heartbeat: drop the stream; the read loop ends and retries.
        abortController?.abort();
      }, STALL_MILLISECONDS);
    }

    function noteDrop() {
      window.clearTimeout(stallTimer);
      if (noticeTimer === undefined) {
        noticeTimer = window.setTimeout(() => {
          // While the browser is offline the state is `offline`.
          if (!isClosed && navigator.onLine) {
            setConnection("reconnecting");
          }
        }, RECONNECTING_NOTICE_MILLISECONDS);
      }
    }

    function scheduleRetry() {
      if (isClosed) {
        return;
      }
      noteDrop();
      if (!navigator.onLine) {
        // The `online` listener below starts the next attempt.
        return;
      }
      window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(
        () => void connect(),
        retryDelayMilliseconds(attemptNumber),
      );
      attemptNumber += 1;
    }

    async function handleClose(closeReason: LiveFeedCloseReason) {
      if (isClosed) {
        return;
      }
      if (closeReason === "forbidden" || closeReason === "not-served") {
        clearTimers();
        setConnection("off");
        return;
      }
      if (closeReason === "unauthorised") {
        /*
         * The access cookie may only need refreshing. An ordinary request
         * goes through the client's single-flight refresh; when that fails
         * too the client ends the session itself, and the feed stays shut.
         */
        const [, sessionError] = await getNavigationCountsApi();
        if (sessionError?.status === 401 || sessionError?.status === 403) {
          clearTimers();
          setConnection("off");
          return;
        }
      }
      scheduleRetry();
    }

    async function connect() {
      if (isClosed) {
        return;
      }
      abortController?.abort();
      const streamController = new AbortController();
      abortController = streamController;

      const closeReason = await openLiveFeedApi({
        lastEventId,
        signal: streamController.signal,
        onOpen: () => {
          attemptNumber = 0;
          window.clearTimeout(noticeTimer);
          noticeTimer = undefined;
          setConnection("live");
          watchForStall();
          if (hasBeenOpen) {
            invalidate(...RESYNC_TAGS);
            for (const notifyResync of resyncListeners.current) {
              notifyResync();
            }
          }
          hasBeenOpen = true;
        },
        onActivity: watchForStall,
        onEvent: (liveFeedEvent) => {
          if (liveFeedEvent.id) {
            lastEventId = liveFeedEvent.id;
          }
          for (const notifyListener of eventListeners.current) {
            notifyListener(liveFeedEvent);
          }
        },
      });

      // A newer attempt owns the connection now.
      if (abortController !== streamController) {
        return;
      }
      void handleClose(closeReason === "aborted" ? "failed" : closeReason);
    }

    function reconnectNow() {
      if (isClosed) {
        return;
      }
      attemptNumber = 0;
      window.clearTimeout(retryTimer);
      // Back online but not connected yet: the stream has been down a while.
      setConnection((currentConnection) =>
        currentConnection === "offline" ? "reconnecting" : currentConnection,
      );
      void connect();
    }

    function handleOffline() {
      abortController?.abort();
      window.clearTimeout(noticeTimer);
      noticeTimer = undefined;
      setConnection("offline");
    }

    window.addEventListener("online", reconnectNow);
    window.addEventListener("offline", handleOffline);
    void connect();

    return () => {
      isClosed = true;
      clearTimers();
      abortController?.abort();
      window.removeEventListener("online", reconnectNow);
      window.removeEventListener("offline", handleOffline);
    };
  }, [activeEstateId, invalidate]);

  useEffect(() => {
    track("realtime_state_changed", { state: connection, transport: "sse" });
  }, [connection]);

  /** Hears every event of the stream until the returned function is called. */
  const subscribe = useCallback((listener: LiveEventListener) => {
    eventListeners.current.add(listener);
    return () => {
      eventListeners.current.delete(listener);
    };
  }, []);

  /** Called after each reconnect: read again whatever is on screen. */
  const subscribeToResync = useCallback((listener: () => void) => {
    resyncListeners.current.add(listener);
    return () => {
      resyncListeners.current.delete(listener);
    };
  }, []);

  return useMemo(
    () => ({
      connection,
      /** The stream has been down for more than five seconds. */
      isReconnecting: connection === "reconnecting",
      subscribe,
      subscribeToResync,
    }),
    [connection, subscribe, subscribeToResync],
  );
}

const RealtimeContext = createContainer(useRealtimeState);

export default RealtimeContext;
