/** Whole numbers with thousands grouped: `3412` → "3,412". */
export function formatCount(count: number): string {
  const roundedCount = Math.round(count);
  const digits = String(Math.abs(roundedCount)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  );
  return roundedCount < 0 ? `−${digits}` : digits;
}

const MONTHS_OFFERED = 12;

/** "2026-12" for the month a day key falls in. */
export function monthKeyOf(dayKey: string): string {
  return dayKey.slice(0, 7);
}

/** The month before or after: `shiftMonthKey("2027-01", -1)` → "2026-12". */
export function shiftMonthKey(monthKey: string, monthCount: number): string {
  const [yearText, monthText] = monthKey.split("-");
  const monthIndex = Number(yearText) * 12 + Number(monthText) - 1 + monthCount;
  return `${Math.floor(monthIndex / 12)}-${String((monthIndex % 12) + 1).padStart(2, "0")}`;
}

/** The current month and the eleven before it, newest first. */
export function lastTwelveMonthKeys(currentMonthKey: string): string[] {
  return Array.from({ length: MONTHS_OFFERED }, (_, monthsBack) =>
    shiftMonthKey(currentMonthKey, -monthsBack),
  );
}

/** A month key as an instant inside that month, for the date formatters. */
export function monthKeyAtMidMonth(monthKey: string): string {
  return `${monthKey}-15T12:00:00+01:00`;
}

/** Whole percent of a part in a whole, 0 when there is no whole. */
export function sharePercent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** "↑ 8% on November", "↓ 3% on November" or "same as November". */
export function monthChangeCaption(
  changePercent: number,
  previousMonthName: string,
): string {
  if (changePercent === 0) {
    return `same as ${previousMonthName}`;
  }
  return `${changePercent > 0 ? "↑" : "↓"} ${Math.abs(Math.round(changePercent))}% on ${previousMonthName}`;
}

/** 4 → "4 hours", 3.5 → "3.5 hours", 1 → "1 hour". */
export function formatHours(hours: number): string {
  const roundedHours = Math.round(hours * 10) / 10;
  return `${roundedHours} ${roundedHours === 1 ? "hour" : "hours"}`;
}
