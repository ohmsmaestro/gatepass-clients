import { copy } from "../../../copy/en";

const MINUTE_MILLISECONDS = 60_000;
const HOUR_MINUTES = 60;
const DAY_MINUTES = 24 * HOUR_MINUTES;
/** A phone that was heard from this recently reads "active now". */
const ACTIVE_NOW_MINUTES = 5;
const WEEK_DAYS = 7;
const MONTH_DAYS = 30;
const YEAR_DAYS = 365;

function minutesSince(isoTime: string, now: Date): number | null {
  const time = Date.parse(isoTime);
  if (Number.isNaN(time)) {
    return null;
  }
  return Math.max(0, Math.floor((now.getTime() - time) / MINUTE_MILLISECONDS));
}

/** "active now", "12 minutes ago", "3 hours ago", "3 days ago". */
export function lastActiveText(lastActiveAt: string, now: Date): string {
  const minutes = minutesSince(lastActiveAt, now);
  if (minutes === null || minutes < ACTIVE_NOW_MINUTES) {
    return copy.security.hub.activeNow;
  }
  if (minutes < HOUR_MINUTES) {
    return copy.security.hub.minutesAgo(minutes);
  }
  if (minutes < DAY_MINUTES) {
    return copy.security.hub.hoursAgo(Math.floor(minutes / HOUR_MINUTES));
  }
  return copy.security.hub.daysAgo(Math.floor(minutes / DAY_MINUTES));
}

/** The place without the state: "Lekki, Lagos" reads "Lekki", as designed. */
export function devicePlace(coarseLocation: string | null | undefined): string | null {
  const place = coarseLocation?.split(",")[0]?.trim();
  return place ? place : null;
}

/** "Last changed 3 months ago"; `null` when the time cannot be read. */
export function passwordAgeText(
  passwordChangedAt: string | undefined,
  now: Date,
): string | null {
  if (passwordChangedAt === undefined) {
    return null;
  }
  const minutes = minutesSince(passwordChangedAt, now);
  if (minutes === null) {
    return null;
  }
  const days = Math.floor(minutes / DAY_MINUTES);
  const hubCopy = copy.security.hub;
  if (days === 0) {
    return hubCopy.lastChanged(hubCopy.changedToday);
  }
  if (days === 1) {
    return hubCopy.lastChanged(hubCopy.changedYesterday);
  }
  if (days < WEEK_DAYS) {
    return hubCopy.lastChanged(hubCopy.changedDaysAgo(days));
  }
  if (days < MONTH_DAYS) {
    return hubCopy.lastChanged(
      hubCopy.changedWeeksAgo(Math.floor(days / WEEK_DAYS)),
    );
  }
  if (days < YEAR_DAYS) {
    return hubCopy.lastChanged(
      hubCopy.changedMonthsAgo(Math.floor(days / MONTH_DAYS)),
    );
  }
  return hubCopy.lastChanged(
    hubCopy.changedYearsAgo(Math.floor(days / YEAR_DAYS)),
  );
}
