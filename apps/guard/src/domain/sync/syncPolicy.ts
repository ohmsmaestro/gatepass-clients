/**
 * The rules of the sync engine that need no I/O (SYSTEM_DESIGN sections
 * 6.3, 6.5 and 6.6): retry delays, the status the guard sees and when the
 * phone's clock is in doubt.
 */
const BACKOFF_FIRST_DELAY_MILLISECONDS = 2_000;
const BACKOFF_MAXIMUM_DELAY_MILLISECONDS = 5 * 60_000;
const BACKOFF_JITTER = 0.2;

/**
 * Delay before retry number `failureCount` (1 = the first retry): 2 s,
 * doubling to a 5 minute cap, ±20 % jitter. `random` is in [0, 1).
 */
export function backoffDelayMilliseconds(
  failureCount: number,
  random: number,
): number {
  const exponent = Math.min(Math.max(failureCount, 1) - 1, 20);
  const baseDelay = Math.min(
    BACKOFF_FIRST_DELAY_MILLISECONDS * 2 ** exponent,
    BACKOFF_MAXIMUM_DELAY_MILLISECONDS,
  );
  return Math.round(baseDelay * (1 - BACKOFF_JITTER + 2 * BACKOFF_JITTER * random));
}

/** A `Retry-After` of a 429, in seconds, overrides the backoff. */
export function retryDelayMilliseconds(
  failureCount: number,
  retryAfterSeconds: number | null,
  random: number,
): number {
  return retryAfterSeconds !== null && retryAfterSeconds > 0
    ? retryAfterSeconds * 1000
    : backoffDelayMilliseconds(failureCount, random);
}

/** Chips and pills go green only this long after a successful cycle. */
export const SYNCED_FRESH_MILLISECONDS = 2 * 60_000;
/** Older than this, Allow screens carry the "Not synced since" strip. */
export const STALE_CACHE_MILLISECONDS = 30 * 60_000;
/** Older than this, an event counter may be behind. */
export const COUNT_FRESH_MILLISECONDS = 60_000;
/** This many waiting uploads: tell the estate office. */
export const OUTBOX_WARNING_COUNT = 5_000;

export type SyncUiKind = "synced" | "syncing" | "offline" | "checkClock";

export interface SyncUiStatus {
  kind: SyncUiKind;
  tone: "green" | "amber";
  /** The last successful cycle; `null` = never. */
  lastSyncAtMilliseconds: number | null;
  pendingCount: number;
  /** Allow screens show the stale strip. */
  isCacheStale: boolean;
  /** Event counters add "count may be behind". */
  isCountBehind: boolean;
  /** 5,000 uploads are waiting. */
  hasOutboxWarning: boolean;
}

interface SyncUiInput {
  isRunning: boolean;
  /** False once a call failed for lack of signal, until one gets through. */
  isOnline: boolean;
  lastSyncAtMilliseconds: number | null;
  nowMilliseconds: number;
  pendingCount: number;
  isClockInDoubt: boolean;
}

/**
 * What the chips on 74, 88, 94 and 95 show. Green only when the last cycle
 * succeeded within two minutes and nothing is waiting to upload.
 */
export function deriveSyncUiStatus(input: SyncUiInput): SyncUiStatus {
  const sinceLastSync =
    input.lastSyncAtMilliseconds === null
      ? Number.POSITIVE_INFINITY
      : input.nowMilliseconds - input.lastSyncAtMilliseconds;
  const isFresh = sinceLastSync <= SYNCED_FRESH_MILLISECONDS;
  let kind: SyncUiKind;
  if (input.isClockInDoubt) {
    kind = "checkClock";
  } else if (input.isRunning) {
    kind = "syncing";
  } else if (!input.isOnline || !isFresh) {
    kind = "offline";
  } else if (input.pendingCount > 0) {
    kind = "syncing";
  } else {
    kind = "synced";
  }
  return {
    kind,
    tone: kind === "synced" ? "green" : "amber",
    lastSyncAtMilliseconds: input.lastSyncAtMilliseconds,
    pendingCount: input.pendingCount,
    isCacheStale: sinceLastSync > STALE_CACHE_MILLISECONDS,
    isCountBehind: sinceLastSync > COUNT_FRESH_MILLISECONDS,
    hasOutboxWarning: input.pendingCount >= OUTBOX_WARNING_COUNT,
  };
}

/** A phone that has not synced for this long is wiped if the platform then refuses it. */
export const UNSYNCED_WIPE_MILLISECONDS = 5 * 24 * 60 * 60_000;
const HTTP_UNAUTHORISED = 401;
const HTTP_FORBIDDEN = 403;

/**
 * The five-day rule (SYSTEM_DESIGN section 3, GRD-FR-006): after five days
 * without a successful sync, once the network is back, a cycle that the
 * platform still refuses to authorise ends in a wipe. No signal alone never
 * wipes, and neither does a phone that has never synced.
 */
export function shouldWipeAfterRefusedSync(input: {
  /** The last successful cycle; `null` = never. */
  lastSyncAtMilliseconds: number | null;
  nowMilliseconds: number;
  /** HTTP status of the call that failed the cycle; `null` = nothing answered. */
  failureStatus: number | null;
}): boolean {
  return (
    input.lastSyncAtMilliseconds !== null &&
    (input.failureStatus === HTTP_UNAUTHORISED ||
      input.failureStatus === HTTP_FORBIDDEN) &&
    input.nowMilliseconds - input.lastSyncAtMilliseconds >=
      UNSYNCED_WIPE_MILLISECONDS
  );
}

/** The phone's clock is not believed past this difference from the platform's. */
export const CLOCK_DOUBT_OFFSET_MILLISECONDS = 5 * 60_000;

export function isOffsetInDoubt(offsetMilliseconds: number): boolean {
  return Math.abs(offsetMilliseconds) > CLOCK_DOUBT_OFFSET_MILLISECONDS;
}

/** Where a pull continues from, and whether it is a full resync. */
export interface PullPlan {
  cursor: string | null;
  isFullResync: boolean;
}

/**
 * Chooses how a pull starts: an interrupted full resync resumes from its
 * own cursor; no cursor at all means a first full snapshot.
 */
export function planPull(
  syncCursor: string | null,
  resyncCursor: string | null,
): PullPlan {
  if (resyncCursor !== null) {
    return { cursor: resyncCursor, isFullResync: true };
  }
  return { cursor: syncCursor, isFullResync: syncCursor === null };
}
