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

/** The periods of the date chip, as days counted back from today. */
export const AUDIT_PERIOD_OPTIONS = [
  { value: "1", label: "Today" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "365", label: "Last 12 months" },
  { value: "730", label: "Last 2 years" },
];

export const DEFAULT_AUDIT_PERIOD = "30";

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
