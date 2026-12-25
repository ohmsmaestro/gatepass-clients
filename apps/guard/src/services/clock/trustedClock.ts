import { isOffsetInDoubt } from "../../domain/sync/syncPolicy";

/**
 * Trusted time (guard ARCHITECTURE section 3, `services/clock`;
 * SYSTEM_DESIGN section 6.6).
 *
 * Every `serverTime` gives an offset (`serverTime − wall clock`) and an
 * anchor pair (`serverTime`, monotonic clock). While the anchor is from this
 * run of the app, trusted now = anchor + monotonic time passed, which does
 * not move when someone changes the phone's clock. Without an anchor it is
 * the wall clock corrected by the last stored offset.
 *
 * The monotonic source is the JavaScript runtime's steady clock: it restarts
 * with the app and can pause while the phone sleeps, so it can run slow but
 * never fast. GRD-117 replaces it with `SystemClock.elapsedRealtime`.
 */
let clockOffsetMilliseconds = 0;
let anchor: { serverMilliseconds: number; elapsedMilliseconds: number } | null =
  null;
let isInDoubt = false;

/** The steady clock may pause in deep sleep; past this drift the wall clock is believed. */
const MAXIMUM_ANCHOR_DRIFT_MILLISECONDS = 2 * 60_000;

export interface ClockReading {
  /** Wall clock, epoch milliseconds, as the phone reports it. */
  wallMilliseconds: number;
  /** Monotonic milliseconds since boot. */
  elapsedMilliseconds: number;
}

export function readClock(): ClockReading {
  return {
    wallMilliseconds: Date.now(),
    elapsedMilliseconds: globalThis.performance.now(),
  };
}

/** Epoch milliseconds, corrected to the platform's clock. */
export function trustedNow(): number {
  const wallTrusted = Date.now() + clockOffsetMilliseconds;
  if (anchor === null) {
    return wallTrusted;
  }
  const anchored =
    anchor.serverMilliseconds +
    (globalThis.performance.now() - anchor.elapsedMilliseconds);
  // The steady clock stopped while the phone slept: the corrected wall
  // clock is the better reading until the next `serverTime`.
  return Math.abs(anchored - wallTrusted) > MAXIMUM_ANCHOR_DRIFT_MILLISECONDS
    ? wallTrusted
    : anchored;
}

/** `serverTime − wall clock` as last learnt. */
export function clockOffset(): number {
  return clockOffsetMilliseconds;
}

export function setClockOffset(offsetMilliseconds: number): void {
  clockOffsetMilliseconds = offsetMilliseconds;
}

/** Whether window edges near now can be trusted (SYSTEM_DESIGN section 6.6). */
export function isClockInDoubt(): boolean {
  return isInDoubt;
}

export function setClockDoubt(isDoubtful: boolean): void {
  isInDoubt = isDoubtful;
}

/**
 * Start-up, before any `serverTime` this run: the stored offset and doubt
 * flag apply, and a wall clock that reads earlier than the last time this
 * phone saved is in doubt.
 */
export function restoreClock(stored: {
  offsetMilliseconds: number;
  wasInDoubt: boolean;
  lastWallMilliseconds: number | null;
}): void {
  clockOffsetMilliseconds = stored.offsetMilliseconds;
  anchor = null;
  isInDoubt =
    stored.wasInDoubt ||
    isOffsetInDoubt(stored.offsetMilliseconds) ||
    (stored.lastWallMilliseconds !== null &&
      Date.now() < stored.lastWallMilliseconds);
}

/**
 * Learns the offset and the anchor from a `serverTime` just received;
 * returns the offset. A good anchor clears the doubt unless the phone's
 * clock is more than five minutes off.
 */
export function adoptServerTime(serverTime: string): number {
  const serverMilliseconds = Date.parse(serverTime);
  if (!Number.isNaN(serverMilliseconds)) {
    clockOffsetMilliseconds = serverMilliseconds - Date.now();
    anchor = {
      serverMilliseconds,
      elapsedMilliseconds: globalThis.performance.now(),
    };
    isInDoubt = isOffsetInDoubt(clockOffsetMilliseconds);
  }
  return clockOffsetMilliseconds;
}

/** A platform timestamp as a time on this phone's own wall clock. */
export function serverTimeToWallMilliseconds(serverTime: string): number {
  return Date.parse(serverTime) - clockOffsetMilliseconds;
}
