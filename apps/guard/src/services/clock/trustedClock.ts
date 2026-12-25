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
 * never fast. Three rules follow from that, all without a native module:
 *
 * 1. Wall clock behind the anchored time: the steady clock cannot have run
 *    fast, so the wall clock was moved back. The anchored time stands.
 * 2. Wall clock jumped while the app was awake and watching
 *    (`noteClockLook`): the steady clock did not stop, so the clock was
 *    changed by hand. The offset absorbs the jump and trusted time carries
 *    on; an offset past five minutes puts the clock in doubt.
 * 3. Wall clock ahead of the anchored time with nobody watching (the phone
 *    slept, or the clock was changed in the background): the two cannot be
 *    told apart here, so the corrected wall clock is believed until the
 *    next `serverTime`. `SystemClock.elapsedRealtime` from the native gate
 *    service closes this last case (GRD-117).
 */
let clockOffsetMilliseconds = 0;
let anchor: { serverMilliseconds: number; elapsedMilliseconds: number } | null =
  null;
let isInDoubt = false;
/** The clocks when the watch last looked, to notice a jump between looks. */
let lastLook: ClockReading | null = null;

/** The steady clock may pause in deep sleep; past this drift the wall clock is believed. */
const MAXIMUM_ANCHOR_DRIFT_MILLISECONDS = 2 * 60_000;
/** Between two looks a few seconds apart, more than this is a changed clock. */
const WALL_JUMP_MILLISECONDS = 30_000;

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
  const wallLead = wallTrusted - anchored;
  if (wallLead < -MAXIMUM_ANCHOR_DRIFT_MILLISECONDS) {
    // The steady clock never runs fast: the wall clock was moved back.
    return anchored;
  }
  // The steady clock stopped while the phone slept: the corrected wall
  // clock is the better reading until the next `serverTime`.
  return wallLead > MAXIMUM_ANCHOR_DRIFT_MILLISECONDS ? wallTrusted : anchored;
}

/**
 * A look at both clocks by the clock watch, every few seconds while the app
 * is in front. `wasAwakeThroughout` is false for the first look after the
 * app was in the background or the timer ran late, when the steady clock
 * may have stopped.
 *
 * Returns the milliseconds the wall clock was moved by since the last look
 * (0 = not moved). A move is taken out of the offset, so `trustedNow` does
 * not change, and the clock is in doubt when the offset is then past five
 * minutes.
 */
export function noteClockLook(wasAwakeThroughout: boolean): number {
  const look = readClock();
  const previousLook = lastLook;
  lastLook = look;
  if (previousLook === null || !wasAwakeThroughout) {
    return 0;
  }
  const wallJumpMilliseconds =
    look.wallMilliseconds -
    previousLook.wallMilliseconds -
    (look.elapsedMilliseconds - previousLook.elapsedMilliseconds);
  if (Math.abs(wallJumpMilliseconds) <= WALL_JUMP_MILLISECONDS) {
    return 0;
  }
  clockOffsetMilliseconds -= wallJumpMilliseconds;
  isInDoubt = isInDoubt || isOffsetInDoubt(clockOffsetMilliseconds);
  return wallJumpMilliseconds;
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
  lastLook = null;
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
