/**
 * Server time (EST-020). Countdowns (code resend, enrolment code, undo)
 * are measured against the platform's clock, because a computer in an
 * estate office may be minutes out. The offset comes from the `Date`
 * header of the platform's answers; until one has been read (or when the
 * browser may not read the header across origins) it is zero and the
 * computer's own clock is used.
 */
let serverOffsetMilliseconds = 0;

/** Offsets smaller than this are network delay, not a wrong clock. */
const IGNORED_OFFSET_MILLISECONDS = 2_000;

/** Called by the HTTP client with the `Date` header of each answer. */
export function noteServerDate(dateHeader: unknown): void {
  if (typeof dateHeader !== "string" || dateHeader === "") {
    return;
  }
  const serverTime = Date.parse(dateHeader);
  if (Number.isNaN(serverTime)) {
    return;
  }
  const measuredOffset = serverTime - Date.now();
  serverOffsetMilliseconds =
    Math.abs(measuredOffset) < IGNORED_OFFSET_MILLISECONDS ? 0 : measuredOffset;
}

/** How far the platform's clock is ahead of this computer's, in ms. */
export function serverTimeOffsetMilliseconds(): number {
  return serverOffsetMilliseconds;
}

/** The current time by the platform's clock, as epoch milliseconds. */
export function serverNow(): number {
  return Date.now() + serverOffsetMilliseconds;
}

/** Whole seconds from now (server time) until `targetTime`; never negative. */
export function secondsUntilServerTime(targetTime: number): number {
  return Math.max(0, Math.ceil((targetTime - serverNow()) / 1000));
}
