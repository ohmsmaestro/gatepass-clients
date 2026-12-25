import { copy } from "../../../shared/copy/en";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const DAYS_PER_WEEK = 7;
const DAYS_PER_MONTH = 30;
const DAYS_PER_YEAR = 365;

/**
 * How long ago something happened, in the words after "Last changed" on
 * 142: "today", "yesterday", "5 days ago", "3 weeks ago", "2 months ago",
 * "1 year ago". `null` for a time that cannot be read or lies ahead.
 */
export function formatAge(
  timestamp: string,
  now: Date = new Date(),
): string | null {
  const ageMilliseconds = now.getTime() - new Date(timestamp).getTime();
  if (Number.isNaN(ageMilliseconds) || ageMilliseconds < 0) {
    return null;
  }
  const ageDays = Math.floor(ageMilliseconds / MILLISECONDS_PER_DAY);
  if (ageDays === 0) {
    return copy.s142.age.today;
  }
  if (ageDays === 1) {
    return copy.s142.age.yesterday;
  }
  if (ageDays < 2 * DAYS_PER_WEEK) {
    return copy.s142.age.daysAgo(ageDays);
  }
  if (ageDays < 2 * DAYS_PER_MONTH) {
    return copy.s142.age.weeksAgo(Math.floor(ageDays / DAYS_PER_WEEK));
  }
  if (ageDays < DAYS_PER_YEAR) {
    return copy.s142.age.monthsAgo(Math.floor(ageDays / DAYS_PER_MONTH));
  }
  return copy.s142.age.yearsAgo(Math.floor(ageDays / DAYS_PER_YEAR));
}
