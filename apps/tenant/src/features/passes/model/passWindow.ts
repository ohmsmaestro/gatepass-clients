import {
  addDaysToDayKey,
  dateFromLagosDayAndMinutes,
  formatDayAndDate,
  formatDayDateAndTime,
  formatTimeRange,
  lagosDayKey,
  lagosMinutesOfDay,
} from "@gatepass/core";
import { copy } from "../../../copy/en";

/** When a guest pass lets someone in. */
export interface PassWindow {
  validFrom: Date;
  validUntil: Date;
}

/** The pieces the "When" sheet edits: a Lagos day and two times of day. */
export interface PassWindowParts {
  dayKey: string;
  fromMinutes: number;
  /** Earlier than or equal to `fromMinutes` means the pass ends the next day. */
  untilMinutes: number;
}

export const TIME_STEP_MINUTES = 5;
export const DEFAULT_GUEST_WINDOW_HOURS = 4;
export const DEFAULT_DELIVERY_WINDOW_MINUTES = 30;
/** The two delivery windows the sheet offers (TEN-147). */
export const DELIVERY_WINDOW_CHOICES = [30, 60] as const;
export const MINIMUM_PARTY_SIZE = 1;
export const MAXIMUM_PARTY_SIZE = 9;

const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const HOURS_PER_DAY = 24;

/** The next 5-minute mark at or after `now`: 1:52 → 1:55. */
export function roundUpToTimeStep(now: Date): Date {
  const stepMilliseconds = TIME_STEP_MINUTES * MILLISECONDS_PER_MINUTE;
  return new Date(Math.ceil(now.getTime() / stepMilliseconds) * stepMilliseconds);
}

/**
 * The start the platform and the gate are given. The sheet shows times on
 * 5-minute marks, so "now" reads as the next mark (1:52 → 1:55); a pass
 * that would begin within that step begins now, otherwise a guest already
 * at the gate is "early" on the gate phone until the mark passes.
 */
export function startOfWindow(window: PassWindow, now: Date): Date {
  const millisecondsUntilStart = window.validFrom.getTime() - now.getTime();
  const isWithinCurrentStep =
    millisecondsUntilStart > 0 &&
    millisecondsUntilStart <= TIME_STEP_MINUTES * MILLISECONDS_PER_MINUTE;
  return isWithinCurrentStep ? now : window.validFrom;
}

/** Guest default: today, from now rounded to 5 minutes, for 4 hours. */
export function defaultGuestWindow(now: Date): PassWindow {
  const validFrom = roundUpToTimeStep(now);
  return {
    validFrom,
    validUntil: new Date(
      validFrom.getTime() +
        DEFAULT_GUEST_WINDOW_HOURS * MINUTES_PER_HOUR * MILLISECONDS_PER_MINUTE,
    ),
  };
}

/** Delivery: from this moment for the chosen number of minutes. */
export function deliveryWindow(now: Date, windowMinutes: number): PassWindow {
  return {
    validFrom: now,
    validUntil: new Date(now.getTime() + windowMinutes * MILLISECONDS_PER_MINUTE),
  };
}

/**
 * The delivery windows on offer: 30 minutes and 1 hour up to the estate's
 * delivery limit; when the limit is shorter than both, the limit itself.
 */
export function deliveryWindowChoices(
  deliveryLimitMinutes: number | undefined,
): number[] {
  if (deliveryLimitMinutes === undefined || deliveryLimitMinutes <= 0) {
    return [...DELIVERY_WINDOW_CHOICES];
  }
  const allowedChoices = DELIVERY_WINDOW_CHOICES.filter(
    (windowMinutes) => windowMinutes <= deliveryLimitMinutes,
  );
  return allowedChoices.length > 0 ? allowedChoices : [deliveryLimitMinutes];
}

export function windowToParts(window: PassWindow): PassWindowParts {
  return {
    dayKey: lagosDayKey(window.validFrom),
    fromMinutes: lagosMinutesOfDay(window.validFrom),
    untilMinutes: lagosMinutesOfDay(window.validUntil),
  };
}

/**
 * Builds the window from the sheet's choices. An end time at or before the
 * start time means the next day, so "10 pm – 2 am" is a four-hour pass.
 */
export function partsToWindow(parts: PassWindowParts): PassWindow | null {
  const validFrom = dateFromLagosDayAndMinutes(parts.dayKey, parts.fromMinutes);
  const untilMinutes =
    parts.untilMinutes <= parts.fromMinutes
      ? parts.untilMinutes + MINUTES_PER_DAY
      : parts.untilMinutes;
  const validUntil = dateFromLagosDayAndMinutes(parts.dayKey, untilMinutes);
  return validFrom && validUntil ? { validFrom, validUntil } : null;
}

/** The day chips of the sheet: today, tomorrow, then dates up to the longest pass. */
export function windowDayChoices(
  now: Date,
  longestPassHours: number | undefined,
): { dayKey: string; label: string }[] {
  const todayKey = lagosDayKey(now);
  const extraDayCount = Math.min(
    6,
    Math.max(1, Math.ceil((longestPassHours ?? HOURS_PER_DAY) / HOURS_PER_DAY)),
  );
  return Array.from({ length: extraDayCount + 1 }, (_unused, dayOffset) => {
    const dayKey = addDaysToDayKey(todayKey, dayOffset);
    const label =
      dayOffset === 0
        ? copy.passes.whenSheet.today
        : dayOffset === 1
          ? copy.passes.whenSheet.tomorrow
          : formatDayAndDate(dateFromLagosDayAndMinutes(dayKey, 12 * 60) ?? now);
    return { dayKey, label };
  });
}

/** "3 days" for 72 hours, "36 hours" when it is not whole days. */
export function formatLimit(limitHours: number): string {
  return limitHours % HOURS_PER_DAY === 0
    ? copy.passes.whenSheet.limitDays(limitHours / HOURS_PER_DAY)
    : copy.passes.whenSheet.limitHours(limitHours);
}

/**
 * Why a window cannot be used, in words, or `null` when it can: the end
 * must be after the start and in the future, and the pass may not be
 * longer than the estate's longest guest pass.
 */
export function windowProblem(
  window: PassWindow,
  now: Date,
  longestPassHours: number | undefined,
  estateName: string,
): string | null {
  if (window.validUntil.getTime() <= window.validFrom.getTime()) {
    return copy.passes.whenSheet.endBeforeStart;
  }
  if (window.validUntil.getTime() <= now.getTime()) {
    return copy.passes.whenSheet.endInPast;
  }
  if (longestPassHours !== undefined && longestPassHours > 0) {
    const windowMinutes =
      (window.validUntil.getTime() - window.validFrom.getTime()) /
      MILLISECONDS_PER_MINUTE;
    if (windowMinutes > longestPassHours * MINUTES_PER_HOUR) {
      return copy.passes.whenSheet.tooLong(
        estateName,
        formatLimit(longestPassHours),
      );
    }
  }
  return null;
}

/** The value of the "When" row: "Today · 2:00 – 6:00 pm", "Sat 20 Dec · 4:00 – 11:00 pm". */
export function windowSummary(window: PassWindow, now: Date): string {
  const fromDayKey = lagosDayKey(window.validFrom);
  if (fromDayKey !== lagosDayKey(window.validUntil)) {
    const lastsUnderOneDay =
      window.validUntil.getTime() - window.validFrom.getTime() <
      MINUTES_PER_DAY * MILLISECONDS_PER_MINUTE;
    if (!lastsUnderOneDay) {
      return copy.passes.newPass.when.span(
        formatDayDateAndTime(window.validFrom),
        formatDayDateAndTime(window.validUntil),
      );
    }
  }
  const timeRange = formatTimeRange(window.validFrom, window.validUntil);
  const todayKey = lagosDayKey(now);
  if (fromDayKey === todayKey) {
    return copy.passes.newPass.when.today(timeRange);
  }
  if (fromDayKey === addDaysToDayKey(todayKey, 1)) {
    return copy.passes.newPass.when.tomorrow(timeRange);
  }
  return copy.passes.newPass.when.otherDay(
    formatDayAndDate(window.validFrom),
    timeRange,
  );
}
