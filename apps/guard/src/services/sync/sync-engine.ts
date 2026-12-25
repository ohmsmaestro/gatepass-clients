import type { SyncedTableName } from "../../data/db/schema";

/**
 * Sync engine contract (guard ARCHITECTURE section 8). Interfaces only.
 *
 * A single-flight state machine, `idle → uploading → pulling → heartbeat →
 * idle` with `backoff`. It is the only writer of synced tables and never
 * runs inside a screen.
 */

export type SyncPhase =
  "idle" | "uploading" | "pulling" | "heartbeat" | "backoff";

/** What started a sync run. */
export type SyncTrigger =
  | "bootstrap"
  | "connectivityRegained"
  | "realtimeHint"
  | "pushHint"
  | "serviceTick"
  | "userRequest"
  | "handover";

/** Status shown by the sync chip, pills and 94 · Offline sync. */
export type SyncUiStatus = "upToDate" | "syncing" | "offline" | "problem";

export interface SyncStatus {
  phase: SyncPhase;
  uiStatus: SyncUiStatus;
  /** ISO-8601 time of the last completed run; `null` before the first. */
  lastSyncedAt: string | null;
  pendingUploadCount: number;
  validPassCount: number;
  lastErrorCode: string | null;
  /** ISO-8601 time of the next retry while in `backoff`. */
  nextAttemptAt: string | null;
}

export type SyncStatusListener = (status: SyncStatus) => void;

export interface SyncEngine {
  start(): void;
  stop(): void;
  /** Asks for a run; coalesced with a run already in flight. */
  requestSync(trigger: SyncTrigger): void;
  getStatus(): SyncStatus;
  /** Subscribes to status changes; returns the unsubscribe function. */
  subscribe(listener: SyncStatusListener): () => void;
  /** Resolves `true` once idle, `false` on timeout. Used by handover. */
  whenIdle(timeoutMilliseconds: number): Promise<boolean>;
}

/** One page of `GET /guard/sync`. */
export interface SyncPage {
  mode: "delta" | "snapshot";
  collection: SyncedCollectionName;
  records: readonly Record<string, unknown>[];
  /** Cursor for the next page; `null` on the last one. */
  nextCursor: string | null;
}

export type SyncedCollectionName =
  | "passes"
  | "tombstones"
  | "reservedCodes"
  | "keys"
  | "deviceKeys"
  | "units"
  | "watchlist"
  | "visitsInside"
  | "rules"
  | "guards"
  | "roster"
  | "announcements";

/**
 * Applies one collection's records. Appliers are registered in a map;
 * unknown collections are ignored for forward compatibility. A snapshot
 * uses shadow tables and an atomic swap.
 */
export interface CollectionApplier {
  collection: SyncedCollectionName;
  table: SyncedTableName;
  apply(page: SyncPage): Promise<void>;
}

export interface BackoffPolicy {
  /** Delay before the given attempt (1-based), with jitter. */
  delayMilliseconds(attemptNumber: number): number;
  reset(): void;
}
