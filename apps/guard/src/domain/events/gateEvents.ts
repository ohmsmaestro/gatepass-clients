import type { Schema } from "@gatepass/api-client";

/**
 * Gate events as they are uploaded (SYSTEM_DESIGN sections 6.3 and 8.1;
 * platform section 9.8). Pure: no I/O and no React Native imports.
 */
export type GateEventType =
  | "CHECK_IN"
  | "CHECK_OUT"
  | "DENIED"
  | "WALK_IN_TURNED_AWAY"
  | "SHIFT_STARTED"
  | "SHIFT_ENDED";

/** One row of `outbox_events`. */
export interface StoredGateEvent {
  /** UUIDv7; the platform's primary key, so a resend is a `DUPLICATE`. */
  eventId: string;
  /** Monotonic on this phone; batches go out oldest first. */
  deviceSequence: number;
  type: string;
  guardId: string | null;
  shiftId: string | null;
  passId: string | null;
  visitId: string | null;
  denyReason: string | null;
  codeEntered: string | null;
  /** The phone's own wall clock when it happened, ISO-8601. */
  deviceTime: string;
  wasOffline: boolean;
  payload: Record<string, unknown>;
}

export type GateEventResult = Schema<"GuardEventResultItem">;

/** The platform takes at most this many events in one batch. */
export const MAXIMUM_BATCH_EVENTS = 100;

/** The envelope of one event; absent ids are left out, not sent as null. */
export function toEventEnvelope(
  event: StoredGateEvent,
): Record<string, unknown> {
  const envelope: Record<string, unknown> = {
    eventId: event.eventId,
    deviceSeq: event.deviceSequence,
    type: event.type,
  };
  if (event.guardId !== null) {
    envelope.guardId = event.guardId;
  }
  if (event.shiftId !== null) {
    envelope.shiftId = event.shiftId;
  }
  if (event.passId !== null) {
    envelope.passId = event.passId;
  }
  if (event.visitId !== null) {
    envelope.visitId = event.visitId;
  }
  if (event.denyReason !== null) {
    envelope.denyReason = event.denyReason;
  }
  if (event.codeEntered !== null) {
    envelope.codeEntered = event.codeEntered;
  }
  envelope.deviceTime = event.deviceTime;
  envelope.wasOffline = event.wasOffline;
  envelope.payload = event.payload;
  return envelope;
}

export interface EventBatch {
  events: StoredGateEvent[];
  /** The exact text that is signed and sent: a bare JSON array. */
  body: string;
}

/**
 * The next batch: the oldest events by device sequence, at most 100, so a
 * check-out never travels before its check-in.
 */
export function buildEventBatch(
  pendingEvents: readonly StoredGateEvent[],
): EventBatch | null {
  if (pendingEvents.length === 0) {
    return null;
  }
  const events = [...pendingEvents]
    .sort((first, second) => first.deviceSequence - second.deviceSequence)
    .slice(0, MAXIMUM_BATCH_EVENTS);
  return { events, body: JSON.stringify(events.map(toEventEnvelope)) };
}

const BASE64_URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function toBase64Url(bytes: Uint8Array): string {
  let encodedText = "";
  for (let position = 0; position < bytes.length; position += 3) {
    const first = bytes[position] ?? 0;
    const second = bytes[position + 1];
    const third = bytes[position + 2];
    const triple = (first << 16) | ((second ?? 0) << 8) | (third ?? 0);
    encodedText += BASE64_URL_ALPHABET[(triple >> 18) & 63];
    encodedText += BASE64_URL_ALPHABET[(triple >> 12) & 63];
    if (second !== undefined) {
      encodedText += BASE64_URL_ALPHABET[(triple >> 6) & 63];
    }
    if (third !== undefined) {
      encodedText += BASE64_URL_ALPHABET[triple & 63];
    }
  }
  return encodedText;
}

export interface SignedEventBatch extends EventBatch {
  headers: {
    "X-Device-Signature": string;
    "X-Device-Signature-Alg": "ed25519";
  };
}

/**
 * Signs the batch with the gate device key: Ed25519 over the UTF-8 bytes of
 * the body exactly as sent, base64url without padding.
 */
export function signEventBatch(
  batch: EventBatch,
  signBody: (body: string) => Uint8Array,
): SignedEventBatch {
  return {
    ...batch,
    headers: {
      "X-Device-Signature": toBase64Url(signBody(batch.body)),
      "X-Device-Signature-Alg": "ed25519",
    },
  };
}

export type EventOutcome =
  | {
      eventId: string;
      status: "ACCEPTED" | "DUPLICATE";
      /** The platform's id for the visit, when it differs from the phone's. */
      serverVisitId: string | null;
      flags: string[];
      result: GateEventResult;
    }
  | {
      eventId: string;
      status: "REJECTED";
      errorCode: string | null;
      result: GateEventResult;
    }
  /** The platform said nothing about this event: it is sent again. */
  | { eventId: string; status: "RETRY" };

/** Matches the per-item results to the events that were sent. */
export function interpretBatchResults(
  sentEvents: readonly StoredGateEvent[],
  results: readonly GateEventResult[],
): EventOutcome[] {
  const resultByEventId = new Map(
    results.map((result) => [result.eventId, result]),
  );
  return sentEvents.map((event): EventOutcome => {
    const result = resultByEventId.get(event.eventId);
    if (result === undefined) {
      return { eventId: event.eventId, status: "RETRY" };
    }
    if (result.result === "REJECTED") {
      return {
        eventId: event.eventId,
        status: "REJECTED",
        errorCode: result.code ?? null,
        result,
      };
    }
    return {
      eventId: event.eventId,
      status: result.result,
      serverVisitId: result.visitId ?? null,
      flags: [...(result.flags ?? [])],
      result,
    };
  });
}

/** Whether the platform reported a clock it does not trust for this batch. */
export function hasClockDoubtFlag(outcomes: readonly EventOutcome[]): boolean {
  return outcomes.some(
    (eventOutcome) =>
      (eventOutcome.status === "ACCEPTED" ||
        eventOutcome.status === "DUPLICATE") &&
      eventOutcome.flags.includes("CLOCK_DOUBT"),
  );
}

/** Requests whose dependencies have all been accepted, oldest first. */
export function selectReadyRequests<
  Request extends { id: string; dependsOn: readonly string[] },
>(
  pendingRequests: readonly Request[],
  isStillWaiting: (outboxId: string) => boolean,
): Request[] {
  const pendingIds = new Set(pendingRequests.map((request) => request.id));
  const readyRequests: Request[] = [];
  const blockedIds = new Set<string>();
  for (const request of pendingRequests) {
    const isBlocked = request.dependsOn.some(
      (dependencyId) =>
        blockedIds.has(dependencyId) ||
        (pendingIds.has(dependencyId) &&
          !readyRequests.some((ready) => ready.id === dependencyId)) ||
        isStillWaiting(dependencyId),
    );
    if (isBlocked) {
      blockedIds.add(request.id);
    } else {
      readyRequests.push(request);
    }
  }
  return readyRequests;
}
