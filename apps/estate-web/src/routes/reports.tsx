/** 198 · Reports (WebReports.dc.html) */
import {
  ArrowDownTrayIcon,
  ArrowRightOnRectangleIcon,
  BanknotesIcon,
  CalendarIcon,
  ClockIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import { todayDayKey } from "@gatepass/core";
import { useMemo, useState } from "react";
import type { MonthlyReport, ReportWeekMetric } from "@/api/interfaces/reports";
import { getMonthlyReportApi } from "@/api/reports";
import { useCan } from "@/components/hooks/use-can";
import { useExportJob } from "@/components/hooks/use-export-job";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useListState } from "@/components/hooks/use-list-state";
import PageHeader from "@/components/layout/page-header";
import BreakdownCard, {
  type BreakdownRow,
} from "@/components/reports/breakdown-card";
import EntriesByWeekCard, {
  REPORT_WEEK_METRICS,
} from "@/components/reports/entries-by-week-card";
import ScheduledReportsCard from "@/components/reports/scheduled-reports-card";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterChipMenu } from "@/components/ui/filter-chip-menu";
import {
  StatCard,
  StatCardGrid,
  StatCardSkeletons,
} from "@/components/ui/stat-card";
import AuthContext from "@/context/auth-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatFullMonthAndYear } from "@/utils/functions/format";
import {
  formatCount,
  formatHours,
  lastTwelveMonthKeys,
  monthChangeCaption,
  monthKeyAtMidMonth,
  monthKeyOf,
  sharePercent,
  shiftMonthKey,
} from "@/utils/functions/reports";

type ExportFormat = "PDF" | "CSV";

/** "December 2026" → "December" */
function monthNameOf(monthKey: string): string {
  return (
    formatFullMonthAndYear(monthKeyAtMidMonth(monthKey)).split(" ")[0] ?? ""
  );
}

/** "Who came in": the four kinds of visit with their share of the month. */
function whoCameInRows(
  whoCameIn: NonNullable<MonthlyReport["whoCameIn"]>,
): BreakdownRow[] {
  const kinds = [
    { key: "guests", label: "Guests", count: whoCameIn.guests },
    { key: "staff", label: "Staff", count: whoCameIn.staff },
    { key: "deliveries", label: "Deliveries", count: whoCameIn.deliveries },
    { key: "walk-ins", label: "Walk-ins", count: whoCameIn.walkIns },
  ];
  const total = kinds.reduce((sum, kind) => sum + kind.count, 0);
  return kinds.map((kind) => ({
    key: kind.key,
    label: kind.label,
    figure: formatCount(kind.count),
    percent: sharePercent(kind.count, total),
  }));
}

function incidentRows(
  incidents: NonNullable<MonthlyReport["incidents"]>,
): BreakdownRow[] {
  return [
    {
      key: "gate-disputes",
      label: "Gate disputes",
      count: incidents.gateDisputes,
    },
    {
      key: "emergency-alerts",
      label: "Emergency alerts",
      count: incidents.emergencyAlerts,
    },
    { key: "overstays", label: "Overstays", count: incidents.overstays },
    {
      key: "estate-issues",
      label: "Estate issues",
      count: incidents.estateIssues,
    },
  ].map((incidentType) => ({
    key: incidentType.key,
    label: incidentType.label,
    figure: formatCount(incidentType.count),
  }));
}

/**
 * The caption under the incident count: "all closed within 4 hours" when
 * every incident of the month is closed, otherwise how many are.
 */
function incidentCaption(
  incidents: NonNullable<MonthlyReport["incidents"]>,
  incidentCount: number,
): string {
  const closedCount = incidents.closed;
  if (closedCount === undefined) {
    return `closed in ${formatHours(incidents.avgHoursToClose)} on average`;
  }
  if (closedCount < incidentCount) {
    return `${formatCount(closedCount)} of ${formatCount(incidentCount)} closed`;
  }
  return incidents.maxHoursToClose === undefined
    ? "all closed"
    : `all closed within ${formatHours(incidents.maxHoursToClose)}`;
}

/**
 * "Busiest gate": the three gates with the most entries, each with its
 * share of the month. An answer without the list draws the first gate.
 */
function busiestGateRows(
  report: MonthlyReport,
  entryCount: number | undefined,
): BreakdownRow[] {
  const gates =
    report.busiestGates ?? (report.busiestGate ? [report.busiestGate] : []);
  return gates
    .filter((gate) => gate.entries > 0)
    .map((gate) => {
      const percent =
        gate.sharePct !== undefined
          ? Math.round(gate.sharePct)
          : entryCount !== undefined
            ? sharePercent(gate.entries, entryCount)
            : undefined;
      return {
        key: gate.gateId,
        label: gate.name,
        figure:
          percent === undefined
            ? formatCount(gate.entries)
            : `${formatCount(gate.entries)} · ${percent}%`,
        percent,
      };
    });
}

/**
 * One calendar month of the estate in figures, for the residents'
 * association and the manager's own planning: gate traffic by week, by
 * kind of visit and by gate, incidents by type, the collection rate of
 * the levies billed and guard hours against the roster. Read-only: no
 * card drills down. The gate, incident and guard cards need Gates &
 * incidents and the collection rate needs Money; a card the role may not
 * see is left out, not emptied. The platform leaves `collection` out for
 * every role for now (as built, M6), so that card is absent until it is
 * sent. The month and the chart's series live in
 * the address bar. "Download PDF" and "Export CSV" ask the platform for
 * the file of the month on screen.
 */
const Reports = () => {
  const canSeeGates = useCan("GATES");
  const canSeeMoney = useCan("MONEY");
  const { membership } = AuthContext.useContainer();
  // Scheduled reports are served to an estate manager only (`x-roles`).
  const isEstateManager = membership?.role === "ESTATE_MANAGER";
  const exportJob = useExportJob();
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(
    null,
  );

  // The options are read once by the list state: the month of opening.
  const currentMonthKey = useMemo(() => monthKeyOf(todayDayKey()), []);
  const monthKeys = useMemo(
    () => lastTwelveMonthKeys(currentMonthKey),
    [currentMonthKey],
  );
  const listState = useListState({
    defaults: {
      month: currentMonthKey,
      metric: "ENTRIES" as ReportWeekMetric,
    },
    allowedValues: { month: monthKeys, metric: REPORT_WEEK_METRICS },
    arrangementFilters: ["metric"],
  });
  const { month, metric } = listState.filters;

  const reportRequest = useFetcher(getMonthlyReportApi, { month });
  const { error } = reportRequest;
  // After a failed request the figures on screen belong to another month.
  const report =
    error || reportRequest.response?.month !== month
      ? undefined
      : reportRequest.response;

  const monthOptions = useMemo(
    () =>
      monthKeys.map((monthKey) => ({
        value: monthKey,
        label: formatFullMonthAndYear(monthKeyAtMidMonth(monthKey)),
      })),
    [monthKeys],
  );
  const monthLabel = formatFullMonthAndYear(monthKeyAtMidMonth(month));
  const monthName = monthNameOf(month);
  const previousMonthName = monthNameOf(shiftMonthKey(month, -1));

  async function exportReport(format: ExportFormat) {
    setExportingFormat(format);
    await exportJob.start({
      kind: "MONTHLY_REPORT",
      format,
      params: { month },
    });
    setExportingFormat(null);
  }

  const gateEntries = canSeeGates ? report?.gateEntries : undefined;
  const entriesByWeek = canSeeGates ? report?.entriesByWeek : undefined;
  const whoCameIn = canSeeGates ? report?.whoCameIn : undefined;
  const incidents = canSeeGates ? report?.incidents : undefined;
  const guardHours = canSeeGates ? report?.guardHours : undefined;
  const hasBusiestGates =
    canSeeGates &&
    (report?.busiestGates !== undefined || report?.busiestGate !== undefined);
  const collection = canSeeMoney ? report?.collection : undefined;

  const incidentCount = incidents
    ? (incidents.total ??
      incidents.gateDisputes +
        incidents.emergencyAlerts +
        incidents.overstays +
        incidents.estateIssues)
    : 0;
  const hasSecondRow = entriesByWeek !== undefined || whoCameIn !== undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        subtitle={`${monthLabel} · for the residents’ association and your own planning`}
        actions={
          <>
            <FilterChipMenu
              label="Month"
              value={month}
              onChange={(chosenMonth) =>
                listState.setFilter("month", chosenMonth)
              }
              options={monthOptions}
              icon={CalendarIcon}
              menuAlignment="right"
            />
            <Button
              variant="outline"
              dimension="md"
              disabled={exportJob.isExporting && exportingFormat !== "PDF"}
              isLoading={exportJob.isExporting && exportingFormat === "PDF"}
              onClick={() => void exportReport("PDF")}
              leftSlot={() => (
                <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Download PDF
            </Button>
            <Button
              variant="outline"
              dimension="md"
              disabled={exportJob.isExporting && exportingFormat !== "CSV"}
              isLoading={exportJob.isExporting && exportingFormat === "CSV"}
              onClick={() => void exportReport("CSV")}
              leftSlot={() => (
                <DocumentTextIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Export CSV
            </Button>
          </>
        }
      />

      {error?.status === 404 ? (
        <Card isPadded={false}>
          <EmptyState
            title="Reports aren’t available yet"
            description="The monthly figures will appear here once they are."
          />
        </Card>
      ) : error ? (
        <Card isPadded={false}>
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the report."
            }
            onRetry={() => void reportRequest.makeRequest()}
            traceId={error.traceId}
          />
        </Card>
      ) : report === undefined ? (
        <StatCardSkeletons cards={4} label="Loading the report" />
      ) : (
        <>
          <StatCardGrid>
            {gateEntries ? (
              <StatCard
                icon={ArrowRightOnRectangleIcon}
                label="Gate entries"
                figure={formatCount(gateEntries.count)}
                caption={
                  gateEntries.count === 0
                    ? `none in ${monthName}`
                    : monthChangeCaption(
                        gateEntries.changePct,
                        previousMonthName,
                      )
                }
              />
            ) : null}
            {incidents ? (
              <StatCard
                icon={ExclamationTriangleIcon}
                label="Incidents"
                figure={formatCount(incidentCount)}
                caption={
                  incidentCount === 0
                    ? `none in ${monthName}`
                    : incidentCaption(incidents, incidentCount)
                }
              />
            ) : null}
            {collection ? (
              <StatCard
                icon={BanknotesIcon}
                label="Collection rate"
                figure={
                  collection.billedKobo > 0
                    ? `${Math.round(collection.ratePct)}%`
                    : "—"
                }
                caption={
                  collection.billedKobo > 0
                    ? `levies billed in ${monthName}`
                    : `no levies billed in ${monthName}`
                }
              />
            ) : null}
            {guardHours ? (
              <StatCard
                icon={ClockIcon}
                label="Guard hours"
                figure={formatCount(guardHours.worked)}
                caption={`of ${formatCount(guardHours.rostered)} on the roster`}
              />
            ) : null}
          </StatCardGrid>

          {hasSecondRow ? (
            <div className="grid items-start gap-4 xl:grid-cols-[1.4fr_1fr]">
              {entriesByWeek ? (
                <EntriesByWeekCard
                  weeks={entriesByWeek}
                  metric={metric}
                  onMetricChange={(chosenMetric) =>
                    listState.setFilter("metric", chosenMetric)
                  }
                  isCurrentMonth={month === currentMonthKey}
                />
              ) : null}
              {whoCameIn ? (
                <BreakdownCard
                  title="Who came in"
                  rows={
                    gateEntries && gateEntries.count === 0
                      ? []
                      : whoCameInRows(whoCameIn)
                  }
                  emptyTitle="No gate activity in this month"
                />
              ) : null}
            </div>
          ) : null}

          <div className="grid items-start gap-4 xl:grid-cols-3">
            {incidents ? (
              <BreakdownCard
                title="Incidents by type"
                rows={incidentRows(incidents)}
              />
            ) : null}
            {hasBusiestGates && report ? (
              <BreakdownCard
                title="Busiest gate"
                rows={busiestGateRows(report, gateEntries?.count)}
                emptyTitle="No gate activity in this month"
              />
            ) : null}
            {isEstateManager ? <ScheduledReportsCard /> : null}
          </div>
        </>
      )}
    </div>
  );
};

export default Reports;
