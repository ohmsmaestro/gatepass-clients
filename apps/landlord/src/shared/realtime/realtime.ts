import {
  reloadAccount,
  useApiClient,
  useAppLockStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import {
  type StompSubscription,
  Client,
  ReconnectionTimeMode,
} from "@stomp/stompjs";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { create } from "zustand";
import { useLandlordProfileId } from "../api/landlordProfile";
import { environment } from "../bootstrap/env";
import {
  afterRealtimeConnected,
  applyRealtimeMessage,
  parseRealtimeMessage,
} from "./realtimeMessages";
import { ensureTextEncoding } from "./textEncoding";

/**
 * The live connection (TICKETS LND-111, SYSTEM_DESIGN section 10): STOMP
 * over WebSocket at `/ws`, opened with the bearer token while the app is
 * signed in, unlocked and in the foreground, closed 30 seconds after it
 * goes to the background, and reconnected with a growing delay (1, 2, 4,
 * 8, 16, then every 30 seconds). Every (re)connection re-reads what is on
 * screen, because a message is a hint and never the only copy of a fact.
 * The same construction as the tenant app's `data/realtime.ts`.
 */

interface RealtimeState {
  /** True while the STOMP connection is up and subscribed. */
  isConnected: boolean;
}

/** The state of the live connection. */
export const useRealtimeStore = create<RealtimeState>()(() => ({
  isConnected: false,
}));

/** `true` while live messages are arriving. */
export function useIsRealtimeConnected(): boolean {
  return useRealtimeStore((realtime) => realtime.isConnected);
}

const NOTIFICATIONS_QUEUE = "/user/queue/notifications";
/** The socket stays open this long after the app leaves the foreground. */
const BACKGROUND_GRACE_MILLISECONDS = 30_000;
const FIRST_RECONNECT_DELAY_MILLISECONDS = 1_000;
const LONGEST_RECONNECT_DELAY_MILLISECONDS = 30_000;
/** The platform's heartbeat interval. */
const HEARTBEAT_MILLISECONDS = 20_000;

function landlordTopic(landlordProfileId: string): string {
  return `/topic/landlords/${landlordProfileId}`;
}

/**
 * The destinations of a signed-in user: the user's notification queue
 * and, acting for a landlord profile, that profile's topic (the platform
 * filters what a caretaker hears by permission).
 */
export function realtimeDestinations(
  landlordProfileId: string | null,
): readonly string[] {
  return landlordProfileId === null
    ? [NOTIFICATIONS_QUEUE]
    : [NOTIFICATIONS_QUEUE, landlordTopic(landlordProfileId)];
}

interface RealtimeConnectionOptions {
  /** The current access token, or `null` when there is none. */
  readAccessToken: () => string | null;
  /**
   * Called before a reconnection that follows a refused one: makes the API
   * client renew the access token (its refresh is single-flight, so the
   * rotating refresh token is never used twice).
   */
  renewAccessToken: () => Promise<void>;
  /** A message arrived on a destination of this profile. */
  onMessage: (frameBody: string) => void;
  /** The connection is up and subscribed. */
  onConnected: () => void;
}

/**
 * One STOMP client and the destinations it should be subscribed to. The
 * wanted destinations can change while connected (profile switch): the
 * difference is subscribed and unsubscribed in place.
 */
function createRealtimeConnection(options: RealtimeConnectionOptions) {
  ensureTextEncoding();
  const subscriptions = new Map<string, StompSubscription>();
  let wantedDestinations: readonly string[] = [];
  let wasRefused = false;

  function synchroniseSubscriptions(): void {
    if (!client.connected) {
      return;
    }
    for (const [destination, subscription] of subscriptions) {
      if (!wantedDestinations.includes(destination)) {
        subscription.unsubscribe();
        subscriptions.delete(destination);
      }
    }
    for (const destination of wantedDestinations) {
      if (!subscriptions.has(destination)) {
        subscriptions.set(
          destination,
          client.subscribe(destination, (frame) =>
            options.onMessage(frame.body),
          ),
        );
      }
    }
  }

  const client = new Client({
    // React Native's own WebSocket; the bearer token goes in the CONNECT frame.
    webSocketFactory: () => new WebSocket(environment.wsUrl),
    reconnectDelay: FIRST_RECONNECT_DELAY_MILLISECONDS,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: LONGEST_RECONNECT_DELAY_MILLISECONDS,
    heartbeatIncoming: HEARTBEAT_MILLISECONDS,
    heartbeatOutgoing: HEARTBEAT_MILLISECONDS,
    // React Native drops the NULL that ends a text frame; binary frames
    // keep it, and a missing one on the way in is put back.
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
    async beforeConnect(stompClient) {
      if (wasRefused) {
        wasRefused = false;
        try {
          await options.renewAccessToken();
        } catch {
          // Offline or signed out: the next attempt tries again.
        }
      }
      const accessToken = options.readAccessToken();
      stompClient.connectHeaders =
        accessToken === null ? {} : { Authorization: `Bearer ${accessToken}` };
    },
    onConnect() {
      // A new socket has no subscriptions, whatever the old one had.
      subscriptions.clear();
      synchroniseSubscriptions();
      useRealtimeStore.setState({ isConnected: true });
      options.onConnected();
    },
    onStompError() {
      // The platform refused the CONNECT or a SUBSCRIBE (expired token, a
      // profile the user no longer acts for): the next attempt starts with
      // a fresh token.
      wasRefused = true;
    },
    onWebSocketClose() {
      subscriptions.clear();
      useRealtimeStore.setState({ isConnected: false });
    },
  });

  return {
    start(): void {
      if (!client.active) {
        client.activate();
      }
    },
    stop(): void {
      subscriptions.clear();
      useRealtimeStore.setState({ isConnected: false });
      if (client.active) {
        void client.deactivate();
      }
    },
    setDestinations(destinations: readonly string[]): void {
      wantedDestinations = destinations;
      synchroniseSubscriptions();
    },
  };
}

type RealtimeConnection = ReturnType<typeof createRealtimeConnection>;

/**
 * Runs the live connection for the signed-in, unlocked app: the user's
 * notification queue and the topic of the landlord profile the app acts
 * for. Mounted once, by `AppServices` in LandlordApp.tsx. No screen talks
 * to the socket; `realtimeMessages.ts` is the one mapping from a message
 * to the reads it makes stale.
 */
export function useRealtimeConnection(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  const hasAccessToken = useSessionStore(
    (session) => session.accessToken !== null,
  );
  const isUnlocked = useAppLockStore(
    (lock) => lock.status !== "locked" && lock.status !== "lockedOut",
  );
  // The mock server speaks HTTP only: there is no socket to open.
  const shouldRun =
    hasAccessToken && isUnlocked && environment.appEnvironment !== "mock";

  // Read by the socket's callbacks, which outlive a profile switch.
  const landlordProfileIdRef = useRef(landlordProfileId);
  const connectionRef = useRef<RealtimeConnection | null>(null);

  useEffect(() => {
    if (!shouldRun) {
      return undefined;
    }
    const connection = createRealtimeConnection({
      readAccessToken: () => useSessionStore.getState().accessToken,
      renewAccessToken: async () => {
        await reloadAccount(apiClient);
      },
      onMessage(frameBody) {
        const message = parseRealtimeMessage(frameBody);
        const currentProfileId = landlordProfileIdRef.current;
        if (message !== null && currentProfileId !== null) {
          applyRealtimeMessage(queryClient, currentProfileId, message);
        }
      },
      onConnected() {
        // Also on the first connection: whatever was read before the
        // socket was up may have changed in between.
        const currentProfileId = landlordProfileIdRef.current;
        if (currentProfileId !== null) {
          void afterRealtimeConnected(queryClient, currentProfileId);
        }
      },
    });
    connectionRef.current = connection;
    connection.setDestinations(
      realtimeDestinations(landlordProfileIdRef.current),
    );

    let backgroundTimer: ReturnType<typeof setTimeout> | null = null;
    function clearBackgroundTimer() {
      if (backgroundTimer !== null) {
        clearTimeout(backgroundTimer);
        backgroundTimer = null;
      }
    }
    if (AppState.currentState === "active") {
      connection.start();
    }
    const appStateSubscription = AppState.addEventListener(
      "change",
      (appState) => {
        if (appState === "active") {
          clearBackgroundTimer();
          connection.start();
        } else if (appState === "background" && backgroundTimer === null) {
          backgroundTimer = setTimeout(() => {
            backgroundTimer = null;
            connection.stop();
          }, BACKGROUND_GRACE_MILLISECONDS);
        }
      },
    );

    return () => {
      clearBackgroundTimer();
      appStateSubscription.remove();
      connection.stop();
      if (connectionRef.current === connection) {
        connectionRef.current = null;
      }
    };
  }, [shouldRun, apiClient, queryClient]);

  // The destinations follow the landlord profile without dropping the socket.
  useEffect(() => {
    landlordProfileIdRef.current = landlordProfileId;
    connectionRef.current?.setDestinations(
      realtimeDestinations(landlordProfileId),
    );
  }, [landlordProfileId]);
}
