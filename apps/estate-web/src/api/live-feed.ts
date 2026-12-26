import type { Schema } from "@gatepass/api-client";
import { API_URL, ESTATE_ID_STORAGE_KEY } from "./client";

/**
 * `GET /estate/live-feed`: the console's realtime stream (server-sent
 * events, cookie auth). Each event is `id:`, `event:` (the type) and
 * `data:` (JSON); a heartbeat comment arrives every 20 s. Events are
 * hints: the console refetches what they touch (estate SYSTEM_DESIGN 5.4,
 * section 8).
 *
 * The stream is read with `fetch` rather than `EventSource`, because the
 * contract needs the `X-Estate-Id` header, which `EventSource` cannot
 * send, and because a refused connection must be told apart from a
 * dropped one (`401` ends the session, `403` and `404` stop the retries).
 *
 * Every console role opens the stream. The platform sends each role what
 * its areas may read (Accounts: `levy.line_paid`, `levy.complete`,
 * `export.ready`, `counts.updated`), so nothing here holds a role back.
 */
export type LiveFeedEvent = Schema<"EstateLiveFeedEvent">;
export type LiveFeedEventType = LiveFeedEvent["type"];

/** Why a stream stopped. */
export type LiveFeedCloseReason =
  /** The caller aborted it (sign-out, estate switch, stall). */
  | "aborted"
  /** `401`: the session is no longer good. */
  | "unauthorised"
  /**
   * `403`: the platform refused the stream (the estate is suspended, or
   * the membership was removed). No console role is refused for its role:
   * Accounts opens the stream too and receives the levy events.
   */
  | "forbidden"
  /** `404`, `405` or `501`: this platform does not serve the feed yet. */
  | "not-served"
  /** The network dropped, the server closed the stream or answered `5xx`. */
  | "failed";

interface LiveFeedStreamOptions {
  /** Sent as `Last-Event-ID` so the server replays what was missed. */
  lastEventId: string | null;
  signal: AbortSignal;
  /** The server accepted the stream. */
  onOpen: () => void;
  /** Bytes arrived (an event or a heartbeat): the stream is alive. */
  onActivity: () => void;
  onEvent: (liveFeedEvent: LiveFeedEvent) => void;
}

const LIVE_FEED_PATH = "estate/live-feed";
const LINE_BREAK_PATTERN = /\r\n|\n|\r/;

function liveFeedUrl(): string {
  return `${API_URL.replace(/\/$/, "")}/${LIVE_FEED_PATH}`;
}

function closeReasonForStatus(status: number): LiveFeedCloseReason {
  if (status === 401) {
    return "unauthorised";
  }
  if (status === 403) {
    return "forbidden";
  }
  if (status === 404 || status === 405 || status === 501) {
    return "not-served";
  }
  return "failed";
}

interface PendingEvent {
  id: string | null;
  type: string;
  dataLines: string[];
}

function emptyPendingEvent(): PendingEvent {
  return { id: null, type: "", dataLines: [] };
}

/** One parsed event, or `null` for a block that is not a usable event. */
function liveFeedEventFrom(
  pendingEvent: PendingEvent,
  fallbackEventId: string | null,
): LiveFeedEvent | null {
  if (pendingEvent.type === "" || pendingEvent.dataLines.length === 0) {
    return null;
  }
  try {
    const eventData: unknown = JSON.parse(pendingEvent.dataLines.join("\n"));
    if (typeof eventData !== "object" || eventData === null) {
      return null;
    }
    return {
      id: pendingEvent.id ?? fallbackEventId ?? "",
      type: pendingEvent.type as LiveFeedEventType,
      data: eventData as LiveFeedEvent["data"],
    };
  } catch {
    return null;
  }
}

/**
 * Opens the stream and reads it until it stops; resolves with the reason.
 * Never rejects: a dropped connection is an ordinary outcome here.
 */
async function openLiveFeedApi({
  lastEventId,
  signal,
  onOpen,
  onActivity,
  onEvent,
}: LiveFeedStreamOptions): Promise<LiveFeedCloseReason> {
  const activeEstateId = localStorage.getItem(ESTATE_ID_STORAGE_KEY);
  let latestEventId = lastEventId;

  try {
    const response = await fetch(liveFeedUrl(), {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      signal,
      headers: {
        Accept: "text/event-stream",
        ...(activeEstateId ? { "X-Estate-Id": activeEstateId } : {}),
        ...(lastEventId ? { "Last-Event-ID": lastEventId } : {}),
      },
    });

    if (!response.ok || !response.body) {
      return closeReasonForStatus(response.status);
    }
    onOpen();

    const streamReader = response.body.getReader();
    const textDecoder = new TextDecoder();
    let unreadText = "";
    let pendingEvent = emptyPendingEvent();

    for (;;) {
      const { done: isStreamDone, value: chunk } = await streamReader.read();
      if (isStreamDone) {
        return "failed";
      }
      onActivity();
      unreadText += textDecoder.decode(chunk, { stream: true });
      const lines = unreadText.split(LINE_BREAK_PATTERN);
      // The last piece is a line still being received.
      unreadText = lines.pop() ?? "";

      for (const line of lines) {
        if (line === "") {
          const liveFeedEvent = liveFeedEventFrom(pendingEvent, latestEventId);
          if (pendingEvent.id !== null) {
            latestEventId = pendingEvent.id;
          }
          pendingEvent = emptyPendingEvent();
          if (liveFeedEvent) {
            onEvent(liveFeedEvent);
          }
          continue;
        }
        if (line.startsWith(":")) {
          // A comment: the server's heartbeat.
          continue;
        }
        const separatorPosition = line.indexOf(":");
        const fieldName =
          separatorPosition === -1 ? line : line.slice(0, separatorPosition);
        const fieldValue =
          separatorPosition === -1
            ? ""
            : line.slice(separatorPosition + 1).replace(/^ /, "");
        if (fieldName === "id") {
          pendingEvent.id = fieldValue;
        } else if (fieldName === "event") {
          pendingEvent.type = fieldValue;
        } else if (fieldName === "data") {
          pendingEvent.dataLines.push(fieldValue);
        }
      }
    }
  } catch {
    return signal.aborted ? "aborted" : "failed";
  }
}

export { openLiveFeedApi };
