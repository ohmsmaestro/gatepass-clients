/**
 * All display formatting goes through `@gatepass/core`, shared with the
 * mobile apps so "₦75,000" and "+234 809 114 2200" are formatted the same
 * everywhere. Components never call `toLocaleString` or `Intl` directly.
 */
export {
  formatNaira as formatAmount,
  formatNairaCompact as formatAmountCompact,
  formatPhone,
  maskPhone,
  formatDate,
  formatDayAndMonth,
  formatMonthAndYear,
  formatDateTime,
  formatTime,
  formatTimeRange,
  formatRelativeDay,
  formatSixDigitCode,
  lagosDayKey,
} from "@gatepass/core";
import { lagosDayKey, parseDayKey } from "@gatepass/core";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * A date as its month in full, in estate time: "January 2024" ("since
 * January 2024" on 190 · resident detail). Empty for a date that cannot
 * be read.
 */
export function formatFullMonthAndYear(dateInput: string | Date): string {
  const calendarDay = parseDayKey(lagosDayKey(dateInput));
  return calendarDay
    ? `${MONTH_NAMES[calendarDay.month - 1] ?? ""} ${calendarDay.year}`
    : "";
}

export function capitalize(text: string): string {
  const lowerCaseText = text.toLowerCase();
  return lowerCaseText.charAt(0).toUpperCase() + lowerCaseText.slice(1);
}

/** Initials for an avatar: "Funmi Adeyemi" → "FA". */
export function initialsOf(fullName: string): string {
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstInitial = nameParts[0]?.charAt(0) ?? "";
  const lastInitial =
    nameParts.length > 1
      ? (nameParts[nameParts.length - 1]?.charAt(0) ?? "")
      : "";
  return `${firstInitial}${lastInitial}`.toUpperCase();
}
