import classNames from "classnames";

export type BarTone = "past" | "current" | "expected";

export interface ChartBar {
  key: string;
  /** What the bar stands for, for the table read by assistive technology: "7 am". */
  name: string;
  value: number;
  /** The bubble on hover: "34 entries". */
  tooltip: string;
  /** `past` 55% green, `current` solid, `expected` pale. */
  tone?: BarTone;
}

export interface ChartAxisLabel {
  /** Position of the bar the label sits under, from 0. */
  barPosition: number;
  label: string;
}

interface BarChartProps {
  /** Names the chart for assistive technology: "Gate entries by hour". */
  label: string;
  /** Heading of the value column in the text alternative: "Entries". */
  valueHeading: string;
  bars: ChartBar[];
  axisLabels: ChartAxisLabel[];
  /** A dashed vertical line with a label: "Now · 2:52 pm". */
  marker?: {
    /** Where along the chart, 0 (left edge) to 1 (right edge). */
    position: number;
    label: string;
  };
  className?: string;
}

const BAR_CLASSES: Record<BarTone, string> = {
  past: "bg-primary-500/[.55]",
  current: "bg-primary-500",
  expected: "bg-primary-100",
};

const GRID_LINE_COUNT = 3;
/** Past this share of the width the marker's label sits to its left. */
const MARKER_LABEL_FLIP_POSITION = 0.8;

/** 34 → 10, 118 → 50: a round step that gives two or three grid lines. */
function gridStepFor(highestValue: number): number {
  if (highestValue <= GRID_LINE_COUNT) {
    return 1;
  }
  const roughStep = highestValue / GRID_LINE_COUNT;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const roundSteps = [1, 2, 5, 10].map((multiple) => multiple * magnitude);
  // The largest round step that still fits two lines under the top bar.
  return (
    [...roundSteps]
      .reverse()
      .find((roundStep) => roundStep * 2 <= highestValue) ?? magnitude
  );
}

/**
 * The design's bar chart ("Gate entries by hour" on 160 · Overview): CSS
 * bars over faint grid lines, a bubble with the value on hover, per-bar
 * tone and an optional dashed marker. The drawing is hidden from
 * assistive technology, which reads the same series as a table.
 */
export const BarChart = ({
  label,
  valueHeading,
  bars,
  axisLabels,
  marker,
  className,
}: BarChartProps) => {
  const highestValue = Math.max(1, ...bars.map((bar) => bar.value));
  const gridStep = gridStepFor(highestValue);
  const gridValues = Array.from(
    { length: GRID_LINE_COUNT },
    (_, lineNumber) => gridStep * (lineNumber + 1),
  ).filter((gridValue) => gridValue <= highestValue);
  const barWidthPercent = bars.length > 0 ? 100 / bars.length : 100;

  return (
    <figure className={className}>
      <div aria-hidden="true">
        <div className="relative ml-7 h-[150px]">
          {gridValues.map((gridValue) => (
            <div
              key={gridValue}
              className="absolute inset-x-0 border-t border-line-soft"
              style={{ bottom: `${(gridValue / highestValue) * 100}%` }}
            >
              <span className="absolute -left-7 -top-2 w-5 text-right font-figure text-tiny tabular-nums text-content-muted">
                {gridValue}
              </span>
            </div>
          ))}
          <div className="absolute inset-0 flex items-end border-b border-line">
            {bars.map((bar) => (
              <div
                key={bar.key}
                className="group/bar relative flex h-full flex-1 items-end justify-center px-[3px]"
              >
                <div
                  className={classNames(
                    "w-full rounded-t-xs",
                    BAR_CLASSES[bar.tone ?? "past"],
                    bar.value > 0 && "min-h-[2px]",
                  )}
                  style={{ height: `${(bar.value / highestValue) * 100}%` }}
                />
                <span
                  className="pointer-events-none absolute left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-sm bg-ink px-2 py-1 text-tiny font-medium text-white shadow-toast group-hover/bar:block"
                  style={{
                    bottom: `calc(${(bar.value / highestValue) * 100}% + 6px)`,
                  }}
                >
                  {bar.tooltip}
                </span>
              </div>
            ))}
          </div>
          {marker ? (
            <div
              className="pointer-events-none absolute -top-1 bottom-0 border-l border-dashed border-content-secondary"
              style={{ left: `${marker.position * 100}%` }}
            >
              <span
                className={classNames(
                  "absolute -top-4 whitespace-nowrap rounded-xs bg-white px-1 text-tiny font-semibold text-content",
                  marker.position > MARKER_LABEL_FLIP_POSITION
                    ? "right-1"
                    : "left-1",
                )}
              >
                {marker.label}
              </span>
            </div>
          ) : null}
        </div>
        <div className="relative ml-7 mt-1.5 h-4">
          {axisLabels.map((axisLabel) => (
            <span
              key={axisLabel.label}
              className="absolute -translate-x-1/2 whitespace-nowrap font-figure text-tiny text-content-muted"
              style={{
                left: `${(axisLabel.barPosition + 0.5) * barWidthPercent}%`,
              }}
            >
              {axisLabel.label}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">{valueHeading}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.key}>
              <th scope="row">{bar.name}</th>
              <td>{bar.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};
