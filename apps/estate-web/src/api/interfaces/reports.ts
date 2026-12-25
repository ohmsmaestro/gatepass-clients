import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/reports/monthly?month=`: 198 · Reports. The platform
 * returns the gate, incident and guard sections to roles holding Gates &
 * incidents and `collection` to roles holding Money; a section the role
 * may not see is left out.
 */
export type MonthlyReport = Schema<"EstateMonthlyReport">;
export type ReportWeek = NonNullable<MonthlyReport["entriesByWeek"]>[number];

/** The series the "Gate entries by week" chart can draw. */
export type ReportWeekMetric = "ENTRIES" | "WALK_INS" | "TURNED_AWAY";

/** `GET` · `PUT /estate/scheduled-reports`: the two emailed reports. */
export type ScheduledReport = Schema<"EstateScheduledReport">;
export type ScheduledReportType = ScheduledReport["type"];
export type ScheduledReportRecipient = ScheduledReport["recipients"][number];
