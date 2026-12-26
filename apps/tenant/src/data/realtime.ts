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
import { environment } from "../app/env";
import { useTenantContext } from "../lib/access";
import { ensureTextEncoding } from "../lib/textEncoding";
import { afterRealtimeReconnected } from "./invalidate";
import { applyRealtimeMessage, parseRealtimeMessage } from "./realtimeActions";

/**
 * The live connection (SYSTEM_DESIGN 9.1, ARCHITECTURE section 7): STOMP
 * over WebSocket at `/ws`, opened with the bearer token once the app is
 * unlocked, closed 30 seconds after it goes to the background, and
 * reconnected with a growing delay. Every (re)connection re-reads what is
 * on screen, because a message is a hint and never the only copy. With the
 * socket blocked the screens fall back to their polling intervals
 * (`useIsRealtimeConnected()` is false).
 */

interface RealtimeState {
  /** True while the STOMP connection is up and subscribed. */
  isConnected: boolean;
  /** Support conversations whose topic is wanted (while the chat is open). */
  supportConversationIds: readonly string[];
}

/** The state of the live connection; screens poll only while it is down. */
export const useRealtimeStore = create<RealtimeState>()(() => ({
  isConnected: false,
  supportConversationIds: [],
}));

/** `true` while live messages are arriving, so a screen need not poll. */
export function useIsRealtimeConnected(): boolean {
  return useRealtimeStore((realtime) => realtime.isConnected);
}

/**
 * Listens to `/topic/support/{conversationId}` for as long as the chat is
 * open (65). Call the returned function when the chat closes.
 */
export function watchSupportConversation(conversationId: string): () => void {
  useRealtimeStore.setState((realtime) => ({
    supportConversationIds: realtime.supportConversationIds.includes(
      conversationId,
    )
      ? realtime.supportConversationIds
      : [...realtime.supportConversationIds, conversationId],
  }));
  return () => {
    useRealtimeStore.setState((realtime) => ({
      supportConversationIds: realtime.supportConversationIds.filter(
        (watchedId) => watchedId !== conversationId,
      ),
    }));
  };
}

const NOTIFICATIONS_QUEUE = "/user/queue/notifications";
/** The socket stays open this long after the app leaves the foreground. */
const BACKGROUND_GRACE_MILLISECONDS = 30_000;
const FIRST_RECONNECT_DELAY_MILLISECONDS = 2_000;
const LONGEST_RECONNECT_DELAY_MILLISECONDS = 60_000;
/** The platform's heartbeat interval. */
const HEARTBEAT_MILLISECONDS = 20_000;

function gateTopic(tenancyId: string): string {
  return `/topic/tenancies/${tenancyId}/gate`;
}

function moneyTopic(tenancyId: string): string {
  return `/topic/tenancies/${tenancyId}/money`;
}

function supportTopic(conversationId: string): string {
  return `/topic/support/${conversationId}`;
}

/**
 * The destinations of a signed-in user: the user's notification queue
 * and, in a home, its gate topic, the money topic for the tenant (a
 * member asking for it is refused) and the topic of each open support chat.
 */
export function realtimeDestinations(
  tenancyId: string | null,
  hearsMoney: boolean,
  supportConversationIds: readonly string[],
): readonly string[] {
  return tenancyId === null
    ? [NOTIFICATIONS_QUEUE]
    : [
        NOTIFICATIONS_QUEUE,
        gateTopic(tenancyId),
        ...(hearsMoney ? [moneyTopic(tenancyId)] : []),
        ...supportConversationIds.map(supportTopic),
      ];
}

export interface RealtimeConnectionOptions {
  /** The current access token, or `null` when there is none. */
  readAccessToken: () => string | null;
  /**
   * Called before a reconnection that follows a refused one: makes the API
   * client renew the access token (its refresh is single-flight, so the
   * rotating refresh token is never used twice).
   */
  renewAccessToken: () => Promise<void>;
  /** A message arrived on a destination of this home. */
  onMessage: (frameBody: string) => void;
  /** The connection is up and subscribed; `isReconnection` after the first. */
  onConnected: (isReconnection: boolean) => void;
  /**
   * `false` for a short-lived side connection (the invite watch), which
   * must not say whether the app's own connection is up. Default `true`.
   */
  reportsConnectionState?: boolean;
}

/**
 * One STOMP client and the destinations it should be subscribed to. The
 * wanted destinations can change while connected (home switch, chat open):
 * the difference is subscribed and unsubscribed in place.
 */
export function createRealtimeConnection(options: RealtimeConnectionOptions) {
  ensureTextEncoding();
  const subscriptions = new Map<string, StompSubscription>();
  let wantedDestinations: readonly string[] = [];
  let hasConnectedBefore = false;
  let wasRefused = false;
  const reportsConnectionState = options.reportsConnectionState !== false;
  function reportConnected(isConnected: boolean): void {
    if (reportsConnectionState) {
      useRealtimeStore.setState({ isConnected });
    }
  }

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
      reportConnected(true);
      options.onConnected(hasConnectedBefore);
      hasConnectedBefore = true;
    },
    onStompError() {
      // The platform refused the CONNECT or a SUBSCRIBE (expired token, a
      // home the user left): the next attempt starts with a fresh token.
      wasRefused = true;
    },
    onWebSocketClose() {
      subscriptions.clear();
      reportConnected(false);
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
      reportConnected(false);
      if (client.active) {
        void client.deactivate();
      }
    },
    setDestinations(destinations: readonly string[]): void {
      wantedDestinations = destinations;
      synchroniseSubscriptions();
    },
    /**
     * Opens the socket again at once instead of waiting out the growing
     * reconnect delay. Nothing happens while it is up, or while the app
     * has stopped it (background).
     */
    reconnectNow(): void {
      if (!client.active || client.connected) {
        return;
      }
      void client.deactivate().then(() => {
        if (activeConnection !== null && !client.active) {
          client.activate();
        }
      });
    },
  };
}

/**
 * Runs the live connection for the signed-in, unlocked app: the user's
 * notification queue and the gate topic of the active home, the money
 * topic for the tenant (not for household members), and the topic of
 * an open support chat. Mounted once (`useSignedInFoundation`).
 */
export function useRealtimeConnection(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const tenantContext = useTenantContext();
  const hasAccessToken = useSessionStore(
    (session) => session.accessToken !== null,
  );
  const isUnlocked = useAppLockStore(
    (lock) => lock.status !== "locked" && lock.status !== "lockedOut",
  );
  const supportConversationIds = useRealtimeStore(
    (realtime) => realtime.supportConversationIds,
  );

  const tenancyId = tenantContext?.tenancyId ?? null;
  // The money topic is the tenant's alone; a member asking for it is refused.
  const hearsMoney = tenantContext?.role === "OWNER";
  const shouldRun = hasAccessToken && isUnlocked;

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
        const currentTenancyId = useSessionStore.getState().activeTenancyId;
        if (message !== null && currentTenancyId !== null) {
          applyRealtimeMessage(queryClient, currentTenancyId, message);
        }
      },
      onConnected() {
        // Also on the first connection: whatever was read before the
        // socket was up may have changed in between.
        const currentTenancyId = useSessionStore.getState().activeTenancyId;
        if (currentTenancyId !== null) {
          void afterRealtimeReconnected(queryClient, currentTenancyId);
        }
      },
    });
    activeConnection = connection;
    connection.setDestinations(wantedDestinationsNow());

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
      if (activeConnection === connection) {
        activeConnection = null;
      }
    };
  }, [shouldRun, apiClient, queryClient]);

  // The destinations follow the active home, the role and an open chat
  // without dropping the socket.
  useEffect(() => {
    wantedDestinations = realtimeDestinations(
      tenancyId,
      hearsMoney,
      supportConversationIds,
    );
    activeConnection?.setDestinations(wantedDestinations);
  }, [tenancyId, hearsMoney, supportConversationIds]);
}

/**
 * Listens to the money topic of a home the user is invited to, while a
 * suggestion waits for the landlord (13 · Review your tenancy invite). The
 * app's own connection (`useRealtimeConnection`) runs only in the
 * signed-in stack and follows the active home, which an invited home is
 * not; the platform lets the invited tenant subscribe. A
 * `proposal.updated` message calls `onProposalUpdated`. The 30-second
 * re-read of the invite stays as the fallback when the socket is blocked.
 */
export function useInviteProposalWatch(
  tenancyId: string | undefined,
  isWaiting: boolean,
  onProposalUpdated: () => void,
): void {
  const apiClient = useApiClient();
  const hasAccessToken = useSessionStore(
    (session) => session.accessToken !== null,
  );
  const shouldRun = isWaiting && tenancyId !== undefined && hasAccessToken;
  const onProposalUpdatedRef = useRef(onProposalUpdated);
  useEffect(() => {
    onProposalUpdatedRef.current = onProposalUpdated;
  }, [onProposalUpdated]);

  useEffect(() => {
    if (!shouldRun || tenancyId === undefined) {
      return undefined;
    }
    const connection = createRealtimeConnection({
      reportsConnectionState: false,
      readAccessToken: () => useSessionStore.getState().accessToken,
      renewAccessToken: async () => {
        await reloadAccount(apiClient);
      },
      onMessage(frameBody) {
        if (parseRealtimeMessage(frameBody)?.type === "proposal.updated") {
          onProposalUpdatedRef.current();
        }
      },
      onConnected() {
        // Nothing to re-read here: the screen reads the invite on its own timer.
      },
    });
    connection.setDestinations([moneyTopic(tenancyId)]);
    if (AppState.currentState === "active") {
      connection.start();
    }
    const appStateSubscription = AppState.addEventListener(
      "change",
      (appState) => {
        if (appState === "active") {
          connection.start();
        } else if (appState === "background") {
          connection.stop();
        }
      },
    );
    return () => {
      appStateSubscription.remove();
      connection.stop();
    };
  }, [shouldRun, tenancyId, apiClient]);
}

/** The destinations the mounted hook wants; read when a connection is made. */
let wantedDestinations: readonly string[] = [NOTIFICATIONS_QUEUE];
let activeConnection: ReturnType<typeof createRealtimeConnection> | null = null;

/** Step 6 of the reconnect sequence (app/useReconnectSync.ts). */
export function reconnectRealtime(): void {
  if (AppState.currentState === "active") {
    activeConnection?.reconnectNow();
  }
}

function wantedDestinationsNow(): readonly string[] {
  return wantedDestinations;
}
