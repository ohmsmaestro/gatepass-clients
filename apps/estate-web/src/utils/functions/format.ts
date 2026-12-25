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
