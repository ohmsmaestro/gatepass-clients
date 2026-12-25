/** 198 · Reports (WebReports.dc.html): the bars of "Gate entries by week". */
import classNames from "classnames";
import { formatCount } from "@/utils/functions/reports";

export interface WeekBar {
  key: string;
  /** Under the bar: "W1". */
  label: string;
  /** For assistive technology: "Week 1, from 30 Nov". */
  name: string;
  value: number;
  /** The current week is not over: its bar is pale. */
  isIncomplete: boolean;
}

interface WeekBarChartProps {
  /** Names the chart for assistive technology: "Gate entries by week". */
  label: string;
  /** Heading of the value column in the text alternative: "Entries". */
  valueHeading: string;
  bars: WeekBar[];
}

/**
 * One bar per week of the month, each with its value above it and its
 * week below, as the artboard draws them: with five bars every value fits
 * on the chart, so nothing is left to a hover. Finished weeks are solid
 * green and the week still running is pale. The drawing is hidden from
 * assistive technology, which reads the same series as a table.
 */
const WeekBarChart = ({ label, valueHeading, bars }: WeekBarChartProps) => {
  const highestValue = Math.max(1, ...bars.map((bar) => bar.value));

  return (
    <figure>
      <div
        aria-hidden="true"
        className="flex h-[190px] items-stretch gap-5 px-2"
      >
        {bars.map((bar) => (
          <div key={bar.key} className="flex min-w-0 flex-1 flex-col">
            <div className="flex flex-1 flex-col items-center justify-end border-b border-line">
              <span className="mb-1.5 font-figure text-sm font-semibold tabular-nums text-content">
                {formatCount(bar.value)}
              </span>
              <div
                className={classNames(
                  "w-full max-w-[72px] rounded-t-sm",
                  bar.isIncomplete ? "bg-primary-100" : "bg-primary-500",
                  bar.value > 0 && "min-h-[2px]",
                )}
                style={{ height: `${(bar.value / highestValue) * 80}%` }}
              />
            </div>
            <span className="mt-1.5 text-center font-figure text-sm text-content-muted">
              {bar.label}
            </span>
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col">{valueHeading}</th>
          </tr>
        </thead>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.key}>
              <th scope="row">
                {bar.name}
                {bar.isIncomplete ? " (not over yet)" : ""}
              </th>
              <td>{bar.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};

export default WeekBarChart;
