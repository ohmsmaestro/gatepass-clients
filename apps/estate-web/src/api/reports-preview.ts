/**
 * Design preview of 198 · Reports: December 2026 holds the artboard's
 * figures; the months before it hold the same figures scaled down, and a
 * month before the estate joined Gatepass (March 2026) is empty. The
 * scheduled-report switches are kept in memory.
 */
import { DESIGN_PREVIEW_SESSION } from "./auth";
import type { MonthlyReport, ScheduledReport } from "./interfaces/reports";

const ARTBOARD_MONTH = "2026-12";
/** The estate's gate phones were enrolled in March 2026. */
const FIRST_MONTH = "2026-03";

function previewAreas(): readonly string[] {
  return DESIGN_PREVIEW_SESSION.memberships.estates[0]?.areas ?? [];
}

/** The artboard's month. Walk-in and turned-away weeks are not drawn; they are sample data. */
const DECEMBER_REPORT: Required<MonthlyReport> = {
  month: ARTBOARD_MONTH,
  gateEntries: { count: 3412, changePct: 8 },
  entriesByWeek: [
    { weekStart: "2026-11-30", entries: 612, walkIns: 44, turnedAway: 9 },
    { weekStart: "2026-12-07", entries: 744, walkIns: 52, turnedAway: 12 },
    { weekStart: "2026-12-14", entries: 690, walkIns: 49, turnedAway: 8 },
    { weekStart: "2026-12-21", entries: 812, walkIns: 58, turnedAway: 14 },
    { weekStart: "2026-12-28", entries: 554, walkIns: 37, turnedAway: 6 },
  ],
  whoCameIn: { guests: 1842, staff: 716, deliveries: 614, walkIns: 240 },
  incidents: {
    gateDisputes: 4,
    emergencyAlerts: 2,
    overstays: 2,
    estateIssues: 1,
    avgHoursToClose: 4,
    total: 9,
    closed: 9,
    maxHoursToClose: 4,
  },
  collection: {
    ratePct: 92,
    billedKobo: 645_000_000,
    collectedKobo: 593_400_000,
  },
  guardHours: { worked: 1904, rostered: 1920 },
  busiestGate: {
    gateId: "00000000-0000-4000-8000-00000000a7e1",
    name: "Gate 1",
    entries: 2108,
    sharePct: 62,
  },
  busiestGates: [
    {
      gateId: "00000000-0000-4000-8000-00000000a7e1",
      name: "Gate 1",
      entries: 2108,
      sharePct: 62,
    },
    {
      gateId: "00000000-0000-4000-8000-00000000a7e2",
      name: "Gate 2",
      entries: 884,
      sharePct: 26,
    },
    {
      gateId: "00000000-0000-4000-8000-00000000a7e3",
      name: "Walk gate",
      entries: 420,
      sharePct: 12,
    },
  ],
};

function monthNumberOf(month: string): number {
  const [yearText, monthText] = month.split("-");
  return Number(yearText) * 12 + Number(monthText);
}

/** `2026-11` → the Monday on or before its first day, then every seventh day. */
function weekStartsOf(month: string, weekCount: number): string[] {
  const [yearText, monthText] = month.split("-");
  const firstDay = new Date(
    Date.UTC(Number(yearText), Number(monthText) - 1, 1),
  );
  const daysSinceMonday = (firstDay.getUTCDay() + 6) % 7;
  return Array.from({ length: weekCount }, (_, weekNumber) =>
    new Date(
      firstDay.getTime() - (daysSinceMonday - weekNumber * 7) * 86_400_000,
    )
      .toISOString()
      .slice(0, 10),
  );
}

function scaled(figure: number, scale: number): number {
  return Math.round(figure * scale);
}

function emptyReport(month: string): Required<MonthlyReport> {
  return {
    month,
    gateEntries: { count: 0, changePct: 0 },
    entriesByWeek: [],
    whoCameIn: { guests: 0, staff: 0, deliveries: 0, walkIns: 0 },
    incidents: {
      gateDisputes: 0,
      emergencyAlerts: 0,
      overstays: 0,
      estateIssues: 0,
      avgHoursToClose: 0,
      total: 0,
      closed: 0,
      maxHoursToClose: 0,
    },
    collection: { ratePct: 0, billedKobo: 0, collectedKobo: 0 },
    guardHours: { worked: 0, rostered: 0 },
    busiestGate: { ...DECEMBER_REPORT.busiestGate, entries: 0, sharePct: 0 },
    busiestGates: [],
  };
}

function fullReport(month: string): Required<MonthlyReport> {
  if (month === ARTBOARD_MONTH) {
    return DECEMBER_REPORT;
  }
  const monthsBefore = monthNumberOf(ARTBOARD_MONTH) - monthNumberOf(month);
  if (monthsBefore < 0 || month < FIRST_MONTH) {
    return emptyReport(month);
  }
  // Each earlier month is a little quieter than the one after it.
  const scale = 0.926 ** monthsBefore;
  const december = DECEMBER_REPORT;
  const weekStarts = weekStartsOf(month, december.entriesByWeek.length);
  return {
    month,
    gateEntries: {
      count: scaled(december.gateEntries.count, scale),
      changePct: monthsBefore % 3 === 2 ? -3 : 8,
    },
    entriesByWeek: december.entriesByWeek.map((week, weekNumber) => ({
      weekStart: weekStarts[weekNumber] ?? week.weekStart,
      entries: scaled(week.entries, scale),
      walkIns: scaled(week.walkIns, scale),
      turnedAway: scaled(week.turnedAway, scale),
    })),
    whoCameIn: {
      guests: scaled(december.whoCameIn.guests, scale),
      staff: scaled(december.whoCameIn.staff, scale),
      deliveries: scaled(december.whoCameIn.deliveries, scale),
      walkIns: scaled(december.whoCameIn.walkIns, scale),
    },
    incidents: {
      gateDisputes: 3 + (monthsBefore % 3),
      emergencyAlerts: monthsBefore % 2,
      overstays: 1 + (monthsBefore % 4),
      estateIssues: monthsBefore % 3,
      avgHoursToClose: 3 + (monthsBefore % 3),
      total:
        4 + (monthsBefore % 3) * 2 + (monthsBefore % 2) + (monthsBefore % 4),
      closed:
        4 + (monthsBefore % 3) * 2 + (monthsBefore % 2) + (monthsBefore % 4),
      maxHoursToClose: 5 + (monthsBefore % 3),
    },
    collection: {
      ratePct: 97 - (monthsBefore % 4),
      billedKobo: december.collection.billedKobo,
      collectedKobo: scaled(
        december.collection.billedKobo,
        (97 - (monthsBefore % 4)) / 100,
      ),
    },
    guardHours: {
      worked: 1920 - 8 * (monthsBefore % 5),
      rostered: 1920,
    },
    busiestGate: {
      ...december.busiestGate,
      entries: scaled(december.busiestGate.entries, scale),
    },
    busiestGates: december.busiestGates.map((gate) => ({
      ...gate,
      entries: scaled(gate.entries, scale),
    })),
  };
}

/** The sections follow the role's areas, as the platform returns them. */
export function previewMonthlyReport(month: string): MonthlyReport {
  const report = fullReport(month);
  const areas = previewAreas();
  const seesGates = areas.includes("GATES");
  const seesMoney = areas.includes("MONEY");
  return {
    month: report.month,
    ...(seesGates
      ? {
          gateEntries: report.gateEntries,
          entriesByWeek: report.entriesByWeek,
          whoCameIn: report.whoCameIn,
          incidents: report.incidents,
          guardHours: report.guardHours,
          busiestGate: report.busiestGate,
          busiestGates: report.busiestGates,
        }
      : {}),
    ...(seesMoney ? { collection: report.collection } : {}),
  };
}

/** "RA chair and you" and "Mr Bayo", both switched on, as 198 draws them. */
let previewScheduledReportList: ScheduledReport[] = [
  {
    type: "MONTHLY_REPORT",
    enabled: true,
    recipients: [
      { userId: null, email: "chair@palmestate-ra.ng", name: "RA chair" },
      {
        userId: DESIGN_PREVIEW_SESSION.user.id,
        email: DESIGN_PREVIEW_SESSION.user.email ?? "funmi@palmestate.ng",
        name: `${DESIGN_PREVIEW_SESSION.user.firstName} ${DESIGN_PREVIEW_SESSION.user.lastName}`,
      },
    ],
  },
  {
    type: "DAILY_SECURITY_SUMMARY",
    enabled: true,
    recipients: [
      { userId: null, email: "bayo.ojo@palmestate.ng", name: "Mr Bayo" },
    ],
  },
];

export function previewScheduledReports(): ScheduledReport[] {
  return previewScheduledReportList;
}

export function previewSaveScheduledReports(
  scheduledReports: ScheduledReport[],
): ScheduledReport[] {
  // As the platform does: only the types sent are replaced.
  previewScheduledReportList = previewScheduledReportList.map(
    (storedReport) =>
      scheduledReports.find(
        (scheduledReport) => scheduledReport.type === storedReport.type,
      ) ?? storedReport,
  );
  return previewScheduledReportList;
}
