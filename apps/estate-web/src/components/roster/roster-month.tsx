/** "Month" on 178 · Shift roster (WebShifts.dc.html); not designed (EST-079). */
import { parseDayKey, todayDayKey } from "@gatepass/core";
import classNames from "classnames";
import { useMemo } from "react";
import { getRosterMonthApi } from "@/api/roster";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useResync } from "@/components/hooks/use-topic";
import Button from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatDayAndMonth } from "@/utils/functions/format";
import {
  coverageByDay,
  dayCoverageText,
  monthCalendarRows,
  noonOf,
} from "@/utils/functions/roster";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SKELETON_ROWS = 5;

interface RosterMonthProps {
  /** The month shown, `YYYY-MM`. */
  month: string;
  /** The gate the roster is filtered by; empty for all gates. */
  gateId: string;
  /** A day was chosen: the page shows its week. */
  onShowDay: (dayKey: string) => void;
  onBackToWeek: () => void;
}

/**
 * The roster of a month, read only: a cell per day that says how many of
 * its shifts have a guard ("6 of 6 covered") or how many do not ("1
 * gap"). A day opens its week, where the roster is changed. While the
 * platform does not serve a month (404) the view says so.
 */
const RosterMonth = ({
  month,
  gateId,
  onShowDay,
  onBackToWeek,
}: RosterMonthProps) => {
  const monthRequest = useFetcher(getRosterMonthApi, { month });
  const { error } = monthRequest;
  // After a failed request the month on screen belongs to an earlier one.
  const roster = error ? undefined : monthRequest.response;
  useResync(() => void monthRequest.makeRequest());

  const calendarRows = useMemo(() => monthCalendarRows(month), [month]);
  const coverage = useMemo(
    () => (roster ? coverageByDay(roster, gateId) : null),
    [roster, gateId],
  );
  const today = todayDayKey();

  if (error?.status === 404) {
    return (
      <EmptyState
        title="Month view isn’t available yet"
        description="Use the week arrows to plan the weeks ahead."
        action={
          <Button variant="outline" dimension="md" onClick={onBackToWeek}>
            Back to week
          </Button>
        }
      />
    );
  }
  if (error) {
    return (
      <ErrorState
        message={
          isAccessDeniedError(error)
            ? NO_PERMISSION_MESSAGE
            : "We couldn’t load the month."
        }
        onRetry={() => void monthRequest.makeRequest()}
        traceId={error.traceId}
      />
    );
  }
  if (!coverage) {
    return (
      <div role="status" className="space-y-1.5 px-5 pb-5">
        <span className="sr-only">Loading the month</span>
        {Array.from({ length: SKELETON_ROWS }, (_, rowNumber) => (
          <Skeleton key={rowNumber} className="h-[72px] w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto px-5 pb-5">
      <div className="grid min-w-[720px] grid-cols-7 gap-1.5">
        {WEEKDAY_LABELS.map((weekdayLabel) => (
          <p
            key={weekdayLabel}
            className="pb-1 text-center text-tiny font-medium text-content-secondary"
          >
            {weekdayLabel}
          </p>
        ))}
        {calendarRows.flat().map((dayKey, cellNumber) => {
          if (dayKey === null) {
            return <span key={`blank-${cellNumber}`} aria-hidden="true" />;
          }
          const dayCoverage = coverage.get(dayKey);
          const coverageText = dayCoverageText(dayCoverage);
          // A gap that is already over is history, not something to fill.
          const hasGap =
            dayKey >= today &&
            dayCoverage !== undefined &&
            dayCoverage.coveredCount < dayCoverage.shiftCount;
          const hasShifts =
            dayCoverage !== undefined && dayCoverage.shiftCount > 0;
          const isToday = dayKey === today;
          return (
            <button
              key={dayKey}
              type="button"
              onClick={() => onShowDay(dayKey)}
              aria-label={`${formatDayAndMonth(noonOf(dayKey))}: ${coverageText}. Open this week`}
              aria-current={isToday ? "date" : undefined}
              className={classNames(
                "flex min-h-[72px] flex-col items-start justify-between rounded border px-2.5 py-2 text-left hover:border-primary-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                hasGap
                  ? "border-warning-strong bg-warning-bg"
                  : "border-line-soft bg-white",
              )}
            >
              <span
                className={classNames(
                  "inline-flex h-6 min-w-6 items-center justify-center rounded-sm px-1 font-figure text-base font-semibold tabular-nums",
                  isToday ? "bg-content text-white" : "text-content",
                )}
              >
                {parseDayKey(dayKey)?.day}
              </span>
              <span
                className={classNames(
                  "text-tiny",
                  hasGap
                    ? "font-semibold text-warning-fg"
                    : hasShifts
                      ? "text-content-secondary"
                      : "text-content-muted",
                )}
              >
                {coverageText}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default RosterMonth;
