/**
 * Trusted time (guard ARCHITECTURE section 3, `services/clock`).
 *
 * `trustedNow` corrects the wall clock with the offset learnt from the last
 * `serverTime`; `elapsedNow` is monotonic and does not move when someone
 * changes the phone's clock. The monotonic source is the JavaScript runtime's
 * steady clock: it restarts at boot and can pause while the phone sleeps, so
 * a lock can run long but never short. GRD-117 replaces it with
 * `SystemClock.elapsedRealtime`.
 */
let clockOffsetMilliseconds = 0;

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
  return Date.now() + clockOffsetMilliseconds;
}

export function setClockOffset(offsetMilliseconds: number): void {
  clockOffsetMilliseconds = offsetMilliseconds;
}

/** Learns the offset from a `serverTime` just received; returns it. */
export function adoptServerTime(serverTime: string): number {
  const serverMilliseconds = Date.parse(serverTime);
  if (!Number.isNaN(serverMilliseconds)) {
    clockOffsetMilliseconds = serverMilliseconds - Date.now();
  }
  return clockOffsetMilliseconds;
}

/** A platform timestamp as a time on this phone's own wall clock. */
export function serverTimeToWallMilliseconds(serverTime: string): number {
  return Date.parse(serverTime) - clockOffsetMilliseconds;
}
