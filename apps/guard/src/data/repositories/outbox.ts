import type { DatabaseTransaction } from "../db/database";

/**
 * Outbox contract (guard ARCHITECTURE sections 7 and 8). Interfaces only.
 *
 * Every gate action is written to the outbox in the same transaction as
 * its local effect and sent later by the sync engine, so the gate keeps
 * working offline.
 */

/** Gate events are batched (≤ 100, ordered by `deviceSequence`) and signed. */
export interface OutboxEvent {
  /** UUIDv7; also the idempotency key of the event. */
  id: string;
  /** Monotonic per-device sequence from `MetaRepo.nextDeviceSeq`. */
  deviceSequence: number;
  eventType: string;
  /** Event payload as built in `domain/events`. */
  payload: Record<string, unknown>;
  /** Trusted time the action happened, ISO-8601. */
  occurredAt: string;
  guardId: string | null;
  attemptCount: number;
}

/** Single requests drained after the event batch, in dependency order. */
export interface OutboxRequest {
  /** UUIDv7; sent as `Idempotency-Key`. */
  id: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body: Record<string, unknown> | null;
  /** Outbox rows that must be accepted before this one is sent. */
  dependsOn: readonly string[];
  /** Short text for the pending list on 94 · Offline sync. */
  label: string;
  createdAt: string;
  attemptCount: number;
  /**
   * The guard session token to send the request with when it may outlive
   * the session (a handover queued offline); otherwise the current session's.
   */
  authToken?: string | null;
}

export type OutboxItemOutcome =
  | { id: string; status: "accepted" }
  | { id: string; status: "duplicate" }
  | { id: string; status: "rejected"; errorCode: string }
  | { id: string; status: "retry"; errorCode?: string };

export interface OutboxRepository {
  enqueueEvent(
    transaction: DatabaseTransaction,
    event: Omit<OutboxEvent, "attemptCount">,
  ): Promise<void>;
  enqueueRequest(
    transaction: DatabaseTransaction,
    request: Omit<OutboxRequest, "attemptCount">,
  ): Promise<void>;
  /** Oldest unsent events by device sequence. */
  nextBatch(limit: number): Promise<OutboxEvent[]>;
  /** Requests whose dependencies have all been accepted. */
  nextRequests(limit: number): Promise<OutboxRequest[]>;
  markResults(
    transaction: DatabaseTransaction,
    outcomes: readonly OutboxItemOutcome[],
  ): Promise<void>;
  pendingCount(): Promise<number>;
  pendingLabels(limit: number): Promise<string[]>;
}
