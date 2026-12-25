import { Client, ReconnectionTimeMode } from "@stomp/stompjs";

/**
 * The STOMP connection to the platform (SYSTEM_DESIGN section 6.6): one
 * subscription to this phone's topic, `Authorization: Bearer <deviceToken>`
 * in `CONNECT`, reconnecting with a backoff of 1 second doubling to 30.
 *
 * Only the transport lives here. What a message means is decided in
 * `services/realtime`; this module hands over the decoded envelope.
 */
export interface RealtimeEnvelope {
  id: string | null;
  type: string;
  occurredAt: string | null;
  data: Record<string, unknown>;
}

export interface RealtimeConnectionOptions {
  /** `wss://api.gatepass.ng/ws` */
  url: string;
  /** Read again before every connection attempt; `null` stops the attempt. */
  readDeviceToken: () => string | null;
  /** `/topic/gate-devices/{deviceId}` */
  topic: string;
  onMessage: (envelope: RealtimeEnvelope) => void;
  onConnected: () => void;
  onDisconnected: () => void;
}

export interface RealtimeConnection {
  close(): void;
}

const FIRST_RECONNECT_MILLISECONDS = 1_000;
const MAXIMUM_RECONNECT_MILLISECONDS = 30_000;
const HEARTBEAT_MILLISECONDS = 20_000;
const CONNECTION_TIMEOUT_MILLISECONDS = 10_000;

/** The STOMP library encodes frames with these; an engine without them cannot run it. */
export function canUseRealtime(): boolean {
  return (
    typeof globalThis.WebSocket === "function" &&
    typeof globalThis.TextEncoder === "function" &&
    typeof globalThis.TextDecoder === "function"
  );
}

function parseEnvelope(body: string): RealtimeEnvelope | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const message = parsed as Record<string, unknown>;
    if (typeof message.type !== "string") {
      return null;
    }
    return {
      id: typeof message.id === "string" ? message.id : null,
      type: message.type,
      occurredAt:
        typeof message.occurredAt === "string" ? message.occurredAt : null,
      data:
        typeof message.data === "object" && message.data !== null
          ? (message.data as Record<string, unknown>)
          : {},
    };
  } catch {
    return null;
  }
}

/** Opens the connection and keeps it open until `close()`. */
export function openRealtimeConnection(
  options: RealtimeConnectionOptions,
): RealtimeConnection {
  const client = new Client({
    brokerURL: options.url,
    reconnectDelay: FIRST_RECONNECT_MILLISECONDS,
    maxReconnectDelay: MAXIMUM_RECONNECT_MILLISECONDS,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    connectionTimeout: CONNECTION_TIMEOUT_MILLISECONDS,
    heartbeatIncoming: HEARTBEAT_MILLISECONDS,
    heartbeatOutgoing: HEARTBEAT_MILLISECONDS,
    // React Native's WebSocket drops the frame's trailing NUL and sends
    // text frames as they are; both switches are the library's own advice.
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
    beforeConnect: (connectingClient) => {
      const deviceToken = options.readDeviceToken();
      if (deviceToken === null) {
        // Not enrolled any more: stop trying.
        void connectingClient.deactivate();
        return;
      }
      connectingClient.connectHeaders = {
        Authorization: `Bearer ${deviceToken}`,
      };
    },
    onConnect: () => {
      client.subscribe(options.topic, (frame) => {
        const envelope = parseEnvelope(frame.body);
        if (envelope !== null) {
          options.onMessage(envelope);
        }
      });
      options.onConnected();
    },
    onWebSocketClose: () => {
      options.onDisconnected();
    },
    onStompError: () => {
      options.onDisconnected();
    },
  });
  client.activate();
  return {
    close() {
      void client.deactivate();
    },
  };
}
