/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html): "Gate entries by hour". */
import {
  formatDayAndMonth,
  formatWeekday,
  lagosMinutesOfDay,
  plural,
} from "@gatepass/core";
import { useMemo } from "react";
import type {
  Overview,
  OverviewRange,
  OverviewSeriesPoint,
  OverviewTypeSplit,
} from "@/api/interfaces/overview";
import {
  BarChart,
  type BarTone,
  type ChartAxisLabel,
  type ChartBar,
} from "@/components/ui/bar-chart";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatTime } from "@/utils/functions/format";

interface EntriesByHourCardProps {
  overview: Overview;
  range: OverviewRange;
  onRangeChange: (range: OverviewRange) => void;
  /** A new range is being read: the bars on screen are the old one's. */
  isRefreshing: boolean;
}

const RANGE_OPTIONS: { value: OverviewRange; label: string }[] = [
  { value: "TODAY", label: "Today" },
  { value: "D7", label: "7 days" },
  { value: "D30", label: "30 days" },
];

const BAR_TONES: Record<OverviewSeriesPoint["kind"], BarTone> = {
  PAST: "past",
  CURRENT: "current",
  EXPECTED: "expected",
};

/** The legend swatches follow the split's order: guests, staff, deliveries, walk-ins. */
const SWATCH_CLASSES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4"];

const HOUR_BUCKET_PATTERN = /^(\d{1,2}):\d{2}$/;
const DAY_BUCKET_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const HOURS_BETWEEN_LABELS = 3;
const DAYS_BETWEEN_LABELS = 5;
const MINUTES_PER_HOUR = 60;

/** 0 → "12a", 9 → "9a", 15 → "3p": the axis under the hourly bars. */
function shortHour(hour: number): string {
  const hourOnClock = hour % 12 === 0 ? 12 : hour % 12;
  return `${hourOnClock}${hour < 12 ? "a" : "p"}`;
}

/** 7 → "7 am": the hour as the text alternative names it. */
function hourName(hour: number): string {
  const hourOnClock = hour % 12 === 0 ? 12 : hour % 12;
  return `${hourOnClock} ${hour < 12 ? "am" : "pm"}`;
}

function noonOf(dayKey: string): string {
  return `${dayKey}T12:00:00+01:00`;
}

/** What a bucket is called: "7 am" for an hour, "24 Dec" for a day. */
function bucketName(bucket: string): string {
  const hourMatch = HOUR_BUCKET_PATTERN.exec(bucket);
  if (hourMatch) {
    return hourName(Number(hourMatch[1]));
  }
  return DAY_BUCKET_PATTERN.test(bucket)
    ? formatDayAndMonth(noonOf(bucket))
    : bucket;
}

function axisLabelsOf(series: OverviewSeriesPoint[]): ChartAxisLabel[] {
  const isDaily = series.every((point) =>
    DAY_BUCKET_PATTERN.test(point.bucket),
  );
  return series.flatMap((point, barPosition) => {
    const hourMatch = HOUR_BUCKET_PATTERN.exec(point.bucket);
    if (hourMatch) {
      const hour = Number(hourMatch[1]);
      return hour % HOURS_BETWEEN_LABELS === 0
        ? [{ barPosition, label: shortHour(hour) }]
        : [];
    }
    if (!isDaily) {
      return [];
    }
    // A week names every day; a month dates every fifth, ending today.
    if (series.length <= 7) {
      return [{ barPosition, label: formatWeekday(noonOf(point.bucket)) }];
    }
    return (series.length - 1 - barPosition) % DAYS_BETWEEN_LABELS === 0
      ? [{ barPosition, label: formatDayAndMonth(noonOf(point.bucket)) }]
      : [];
  });
}

/**
 * The entries chart: one bar per hour today (past hours at 55% green, the
 * current hour solid, later hours pale for what is usually expected) with
 * a dashed "Now" line, or one bar per day for 7 and 30 days. Under it, who
 * came in by type. The range lives in the address bar.
 */
const EntriesByHourCard = ({
  overview,
  range,
  onRangeChange,
  isRefreshing,
}: EntriesByHourCardProps) => {
  const series = useMemo(
    () => overview.entriesSeries ?? [],
    [overview.entriesSeries],
  );
  const typeSplit: OverviewTypeSplit[] = overview.typeSplit ?? [];
  const isToday = range === "TODAY";
  const hasEntries = series.some((point) => point.count > 0);

  const bars = useMemo(
    (): ChartBar[] =>
      series.map((point) => ({
        key: point.bucket,
        name: bucketName(point.bucket),
        value: point.count,
        tooltip: plural(point.count, "entry", "entries"),
        tone: BAR_TONES[point.kind],
      })),
    [series],
  );
  const axisLabels = useMemo(() => axisLabelsOf(series), [series]);

  // The "Now" line sits inside the current hour, by the minutes gone.
  const currentBarPosition = series.findIndex(
    (point) => point.kind === "CURRENT",
  );
  const now = new Date();
  const marker =
    isToday && currentBarPosition >= 0 && series.length > 0
      ? {
          position:
            (currentBarPosition +
              (lagosMinutesOfDay(now) % MINUTES_PER_HOUR) / MINUTES_PER_HOUR) /
            series.length,
          label: `Now · ${formatTime(now)}`,
        }
      : undefined;

  const busiestSentence = overview.busiest
    ? `Busiest ${isToday ? "at" : "on"} ${overview.busiest.label} · ${plural(overview.busiest.count, "entry", "entries")}`
    : undefined;

  return (
    <Card>
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-md font-semibold text-content">
            {isToday ? "Gate entries by hour" : "Gate entries by day"}
          </h2>
          {busiestSentence && hasEntries ? (
            <p className="mt-0.5 text-sm text-content-secondary">
              {busiestSentence}
            </p>
          ) : null}
        </div>
        <SegmentedControl
          label="Chart range"
          options={RANGE_OPTIONS}
          value={range}
          onChange={onRangeChange}
        />
      </div>

      {hasEntries ? (
        <div
          aria-busy={isRefreshing}
          className={isRefreshing ? "opacity-60" : undefined}
        >
          <BarChart
            label={isToday ? "Gate entries by hour" : "Gate entries by day"}
            valueHeading="Entries"
            bars={bars}
            axisLabels={axisLabels}
            marker={marker}
          />
          {typeSplit.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line-soft pt-3 text-sm text-content-secondary">
              {typeSplit.map((slice, slicePosition) => (
                <li key={slice.category} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-xs ${SWATCH_CLASSES[slicePosition % SWATCH_CLASSES.length] ?? "bg-chart-1"}`}
                  />
                  {slice.label}
                  <strong className="font-figure font-semibold tabular-nums text-content">
                    {slice.pct}%
                  </strong>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <EmptyState
          title={isToday ? "No entries yet today" : "No entries in this period"}
        />
      )}
    </Card>
  );
};

export default EntriesByHourCard;
