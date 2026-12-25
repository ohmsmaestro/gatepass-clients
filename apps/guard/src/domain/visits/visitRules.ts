/**
 * Visit rules computed on the phone so they work offline (SYSTEM_DESIGN
 * sections 8.1 and 11.1). The platform recomputes `allowedUntil` and its
 * value wins at the next pull.
 */
export type VisitCategory =
  "GUEST" | "DELIVERY" | "STAFF" | "EVENT_GUEST" | "WALK_IN";

const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_PER_DAY = 86_400_000;

/** Minutes of the estate's day, the estate's weekday (0 = Sunday) and the start of its day. */
export function estateDayParts(
  nowMilliseconds: number,
  utcOffsetMinutes: number,
): { weekday: number; minutesOfDay: number; dayStartMilliseconds: number } {
  const localMilliseconds =
    nowMilliseconds + utcOffsetMinutes * MILLISECONDS_PER_MINUTE;
  const dayNumber = Math.floor(localMilliseconds / MILLISECONDS_PER_DAY);
  const millisecondsOfDay = localMilliseconds - dayNumber * MILLISECONDS_PER_DAY;
  return {
    // 1 January 1970 was a Thursday (4, with Sunday = 0).
    weekday: (((dayNumber + 4) % 7) + 7) % 7,
    minutesOfDay: Math.floor(millisecondsOfDay / MILLISECONDS_PER_MINUTE),
    dayStartMilliseconds:
      dayNumber * MILLISECONDS_PER_DAY -
      utcOffsetMinutes * MILLISECONDS_PER_MINUTE,
  };
}

interface AllowedUntilInput {
  category: VisitCategory;
  checkedInAtMilliseconds: number;
  /** Guest and event passes: the end of the pass window. */
  passValidUntilMilliseconds: number | null;
  /** Staff passes: leave-by, minutes of the estate's day. */
  leaveByMinutes: number | null;
  deliveryLimitMinutes: number;
  walkInLimitMinutes: number;
  utcOffsetMinutes: number;
}

/**
 * Guest and event = pass `validUntil`; staff = today at leave-by; delivery =
 * check-in + the estate's delivery limit; walk-in = check-in + its walk-in
 * limit.
 */
export function computeAllowedUntil(input: AllowedUntilInput): number {
  switch (input.category) {
    case "DELIVERY":
      return (
        input.checkedInAtMilliseconds +
        input.deliveryLimitMinutes * MILLISECONDS_PER_MINUTE
      );
    case "WALK_IN":
      return (
        input.checkedInAtMilliseconds +
        input.walkInLimitMinutes * MILLISECONDS_PER_MINUTE
      );
    case "STAFF": {
      if (input.leaveByMinutes === null) {
        return (
          input.passValidUntilMilliseconds ?? input.checkedInAtMilliseconds
        );
      }
      const { dayStartMilliseconds, minutesOfDay } = estateDayParts(
        input.checkedInAtMilliseconds,
        input.utcOffsetMinutes,
      );
      const leaveByToday =
        dayStartMilliseconds + input.leaveByMinutes * MILLISECONDS_PER_MINUTE;
      // A night schedule that ends after midnight ends tomorrow.
      return input.leaveByMinutes < minutesOfDay
        ? leaveByToday + MILLISECONDS_PER_DAY
        : leaveByToday;
    }
    case "GUEST":
    case "EVENT_GUEST":
      return input.passValidUntilMilliseconds ?? input.checkedInAtMilliseconds;
  }
}

/** Whole seconds past `allowedUntil`; 0 while the visit is within its time. */
export function overstaySeconds(
  allowedUntilMilliseconds: number | null,
  nowMilliseconds: number,
): number {
  if (allowedUntilMilliseconds === null) {
    return 0;
  }
  return Math.max(
    0,
    Math.floor((nowMilliseconds - allowedUntilMilliseconds) / 1000),
  );
}

/**
 * The quick "Out" on the on-site list is for a visit with nothing to hand
 * back or check: an ID held at the gate, a vehicle or an overstay opens the
 * detailed check-out instead (GRD-161).
 */
export function needsDetailedCheckOut(
  visit: {
    isIdHeld: boolean;
    plate: string | null;
    allowedUntilMilliseconds: number | null;
  },
  nowMilliseconds: number,
): boolean {
  return (
    visit.isIdHeld ||
    (visit.plate !== null && visit.plate !== "") ||
    overstaySeconds(visit.allowedUntilMilliseconds, nowMilliseconds) > 0
  );
}
