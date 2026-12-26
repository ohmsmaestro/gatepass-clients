import { AppError } from "@gatepass/api-client";
import NetInfo from "@react-native-community/netinfo";
import {
  type QueryClient,
  focusManager,
  onlineManager,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";

interface ConnectivityState {
  /**
   * False once the phone reports no connection or the internet as
   * unreachable, or after two requests in ten seconds got no answer.
   */
  isOnline: boolean;
  setOnline: (isOnline: boolean) => void;
}

/** Whether the phone can reach the platform. Starts optimistic. */
export const useConnectivityStore = create<ConnectivityState>()((setState) => ({
  isOnline: true,
  setOnline(isOnline) {
    setState({ isOnline });
  },
}));

/** `true` while the phone has a connection. */
export function useIsOnline(): boolean {
  return useConnectivityStore((connectivity) => connectivity.isOnline);
}

function isReachable(connection: {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}): boolean {
  // `null` means "not known yet"; only a definite "no" counts as offline.
  return (
    connection.isConnected !== false && connection.isInternetReachable !== false
  );
}

function applyOnline(isOnline: boolean): void {
  if (useConnectivityStore.getState().isOnline !== isOnline) {
    useConnectivityStore.getState().setOnline(isOnline);
  }
  onlineManager.setOnline(isOnline);
}

/** Two requests without an answer inside this window mean "offline". */
const FAILURE_WINDOW_MILLISECONDS = 10_000;
const FAILURES_FOR_OFFLINE = 2;

let recentFailureTimes: number[] = [];
/** What the OS said last; a request heuristic never overrides a definite "no". */
let isReachableByOperatingSystem = true;

/**
 * The request half of connectivity: the OS can report a connection that
 * reaches nothing (captive portal, dead mobile data). Two transport
 * failures inside ten seconds switch the app to offline; one answer from
 * the platform, of any status, switches it back.
 */
export function noteRequestOutcome(
  outcome: "answered" | "noAnswer",
  now: number = Date.now(),
): void {
  if (outcome === "answered") {
    recentFailureTimes = [];
    if (isReachableByOperatingSystem) {
      applyOnline(true);
    }
    return;
  }
  recentFailureTimes = [
    ...recentFailureTimes.filter(
      (failureTime) => now - failureTime < FAILURE_WINDOW_MILLISECONDS,
    ),
    now,
  ];
  if (recentFailureTimes.length >= FAILURES_FOR_OFFLINE) {
    applyOnline(false);
    schedulePlatformProbe();
  }
}

/** How often the platform is asked while only the heuristic says "offline". */
const PLATFORM_PROBE_INTERVAL_MILLISECONDS = 5_000;
const PLATFORM_PROBE_TIMEOUT_MILLISECONDS = 5_000;

/** The address asked by the probe: the API origin, set by the wiring. */
let platformProbeUrl: string | null = null;
let platformProbeTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Offline by the heuristic pauses every query, so nothing would ever be
 * answered again and the app would stay "offline" until the OS reported a
 * network change (a platform outage changes none). While the OS still has
 * a connection, the platform is asked every few seconds; an answer of any
 * status brings the app back online and the paused queries resume.
 */
function schedulePlatformProbe(): void {
  if (platformProbeUrl === null || platformProbeTimer !== null) {
    return;
  }
  platformProbeTimer = setTimeout(() => {
    platformProbeTimer = null;
    void probePlatform();
  }, PLATFORM_PROBE_INTERVAL_MILLISECONDS);
}

async function probePlatform(): Promise<void> {
  if (
    platformProbeUrl === null ||
    !isReachableByOperatingSystem ||
    useConnectivityStore.getState().isOnline
  ) {
    return;
  }
  const abortController = new AbortController();
  const timeoutHandle = setTimeout(
    () => abortController.abort(),
    PLATFORM_PROBE_TIMEOUT_MILLISECONDS,
  );
  try {
    await fetch(platformProbeUrl, {
      method: "HEAD",
      signal: abortController.signal,
    });
    noteRequestOutcome("answered");
  } catch {
    schedulePlatformProbe();
  } finally {
    clearTimeout(timeoutHandle);
  }
}

/** Feeds `noteRequestOutcome` from a thrown request error. */
export function noteRequestError(thrownValue: unknown): void {
  if (thrownValue instanceof AppError) {
    noteRequestOutcome(thrownValue.isNetworkError ? "noAnswer" : "answered");
  }
}

/** Asks the OS again ("Try again" on the offline screens). Resolves the fresh answer. */
export async function recheckConnectivity(): Promise<boolean> {
  const connection = await NetInfo.refresh();
  isReachableByOperatingSystem = isReachable(connection);
  recentFailureTimes = [];
  applyOnline(isReachableByOperatingSystem);
  return isReachableByOperatingSystem;
}

/**
 * Wires NetInfo and the request heuristic to the connectivity store and to
 * TanStack Query's `onlineManager` (paused queries resume on reconnect),
 * and `AppState` to its `focusManager` (stale queries refetch when the app
 * returns to the foreground). Mounted once, by the app root; pass the
 * query client to feed the heuristic from every query and mutation, and
 * the API origin so that an "offline" declared by the heuristic ends when
 * the platform answers again.
 */
export function useConnectivityWiring(
  queryClient?: QueryClient,
  platformUrl?: string,
): void {
  useEffect(() => {
    platformProbeUrl = platformUrl ?? null;
    return () => {
      platformProbeUrl = null;
      if (platformProbeTimer !== null) {
        clearTimeout(platformProbeTimer);
        platformProbeTimer = null;
      }
    };
  }, [platformUrl]);

  useEffect(() => {
    const stopListening = NetInfo.addEventListener((connection) => {
      isReachableByOperatingSystem = isReachable(connection);
      if (isReachableByOperatingSystem) {
        recentFailureTimes = [];
      }
      applyOnline(isReachableByOperatingSystem);
    });
    const appStateSubscription = AppState.addEventListener(
      "change",
      (appState) => {
        focusManager.setFocused(appState === "active");
      },
    );
    return () => {
      stopListening();
      appStateSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!queryClient) {
      return undefined;
    }
    const stopWatchingQueries = queryClient
      .getQueryCache()
      .subscribe((cacheEvent) => {
        if (cacheEvent.type !== "updated") {
          return;
        }
        if (cacheEvent.action.type === "error") {
          noteRequestError(cacheEvent.action.error);
        } else if (cacheEvent.action.type === "success") {
          noteRequestOutcome("answered");
        }
      });
    const stopWatchingMutations = queryClient
      .getMutationCache()
      .subscribe((cacheEvent) => {
        if (cacheEvent.type !== "updated") {
          return;
        }
        if (cacheEvent.action.type === "error") {
          noteRequestError(cacheEvent.action.error);
        } else if (cacheEvent.action.type === "success") {
          noteRequestOutcome("answered");
        }
      });
    return () => {
      stopWatchingQueries();
      stopWatchingMutations();
    };
  }, [queryClient]);
}
