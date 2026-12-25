/** 198 · Reports (WebReports.dc.html): "Gate entries by week". */
import { formatDayAndMonth } from "@gatepass/core";
import type { ReportWeek, ReportWeekMetric } from "@/api/interfaces/reports";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  type SegmentedOption,
  SegmentedControl,
} from "@/components/ui/segmented-control";
import WeekBarChart, { type WeekBar } from "./week-bar-chart";

export const REPORT_WEEK_METRICS: readonly ReportWeekMetric[] = [
  "ENTRIES",
  "WALK_INS",
  "TURNED_AWAY",
];

const METRIC_OPTIONS: SegmentedOption<ReportWeekMetric>[] = [
  { value: "ENTRIES", label: "Entries" },
  { value: "WALK_INS", label: "Walk-ins" },
  { value: "TURNED_AWAY", label: "Turned away" },
];

const METRIC_HEADINGS: Record<ReportWeekMetric, string> = {
  ENTRIES: "Entries",
  WALK_INS: "Walk-ins",
  TURNED_AWAY: "Turned away",
};

interface EntriesByWeekCardProps {
  weeks: ReportWeek[];
  metric: ReportWeekMetric;
  onMetricChange: (metric: ReportWeekMetric) => void;
  /** The month is still running: its last week is drawn pale. */
  isCurrentMonth: boolean;
}

function weekValue(week: ReportWeek, metric: ReportWeekMetric): number {
  if (metric === "WALK_INS") {
    return week.walkIns;
  }
  return metric === "TURNED_AWAY" ? week.turnedAway : week.entries;
}

/**
 * The month's gate traffic week by week (W1 … W5), as entries, walk-ins
 * or people turned away. One series at a time, so the card needs no
 * legend: the chosen segment names what the bars count.
 */
const EntriesByWeekCard = ({
  weeks,
  metric,
  onMetricChange,
  isCurrentMonth,
}: EntriesByWeekCardProps) => {
  const bars: WeekBar[] = weeks.map((week, weekPosition) => ({
    key: week.weekStart,
    label: `W${weekPosition + 1}`,
    name: `Week ${weekPosition + 1}, from ${formatDayAndMonth(`${week.weekStart}T12:00:00+01:00`)}`,
    value: weekValue(week, metric),
    isIncomplete: isCurrentMonth && weekPosition === weeks.length - 1,
  }));
  const hasActivity = weeks.some((week) => week.entries > 0);

  return (
    <Card>
      <CardHeader
        title="Gate entries by week"
        action={
          <SegmentedControl
            label="What the bars count"
            options={METRIC_OPTIONS}
            value={metric}
            onChange={onMetricChange}
          />
        }
      />
      {hasActivity ? (
        <WeekBarChart
          label={`Gate entries by week: ${METRIC_HEADINGS[metric].toLowerCase()}`}
          valueHeading={METRIC_HEADINGS[metric]}
          bars={bars}
        />
      ) : (
        <EmptyState title="No gate activity in this month" />
      )}
    </Card>
  );
};

export default EntriesByWeekCard;
