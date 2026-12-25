import { formatDayAndMonth, formatTime, lagosDayKey } from "./format";
import type { AuditArea } from "@/api/interfaces/audit";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** `area` → the words of the Area column and the area filter. */
export const AUDIT_AREA_LABELS: Record<AuditArea, string> = {
  GATE_ACTIVITY: "Gate activity",
  INCIDENTS: "Incidents",
  WATCHLIST: "Watchlist",
  GUARDS: "Guards",
  SHIFT_ROSTER: "Shift roster",
  UNITS: "Houses & units",
  LANDLORDS: "Landlords",
  RESIDENTS: "Residents",
  LEVIES: "Levies",
  ANNOUNCEMENTS: "Announcements",
  REPORTS: "Reports",
  VISITOR_RULES: "Visitor rules",
  SETTINGS: "Settings",
  TEAM: "Team",
  ACCOUNT: "Account",
};

/** The date chip's "Custom range": two days chosen by hand. */
export const CUSTOM_AUDIT_PERIOD = "CUSTOM";

/**
 * The periods of the date chip (estate PRD 6.13), as days counted back
 * from today, then the custom range.
 */
export const AUDIT_PERIOD_OPTIONS = [
  { value: "30", label: "Last 30 days" },
  { value: "7", label: "Last 7 days" },
  { value: "90", label: "Last 3 months" },
  { value: CUSTOM_AUDIT_PERIOD, label: "Custom range" },
];

export const DEFAULT_AUDIT_PERIOD = "30";
export const AUDIT_PERIODS: readonly string[] = AUDIT_PERIOD_OPTIONS.map(
  (periodOption) => periodOption.value,
);

/** The log is kept for two years: the earliest day a range can start. */
const RETENTION_DAYS = 730;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function earliestAuditDay(now: Date = new Date()): string {
  return lagosDayKey(now.getTime() - RETENTION_DAYS * MILLISECONDS_PER_DAY);
}

/** A `YYYY-MM-DD` day from the address bar, or empty when it is not one. */
export function auditDayOf(dayText: string): string {
  return DAY_PATTERN.test(dayText) ? dayText : "";
}

/** First day of a period that ends today, as `YYYY-MM-DD` in Lagos. */
export function periodStartDay(
  periodDays: string,
  now: Date = new Date(),
): string {
  const daysBack = Math.max(1, Number(periodDays)) - 1;
  return lagosDayKey(now.getTime() - daysBack * MILLISECONDS_PER_DAY);
}

/** "Today 2:55 pm", "Yesterday 4:22 pm", then "22 Dec 3:10 pm". */
export function auditTimeLabel(at: string, now: Date = new Date()): string {
  const dayKey = lagosDayKey(at);
  const time = formatTime(at);
  if (dayKey === lagosDayKey(now)) {
    return `Today ${time}`;
  }
  if (dayKey === lagosDayKey(now.getTime() - MILLISECONDS_PER_DAY)) {
    return `Yesterday ${time}`;
  }
  return `${formatDayAndMonth(at)} ${time}`;
}
