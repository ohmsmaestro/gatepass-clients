/** 198 · Reports (WebReports.dc.html): "Who came in", "Incidents by type" and "Busiest gate". */
import classNames from "classnames";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export interface BreakdownRow {
  key: string;
  label: string;
  /** Right of the label, already formatted: "1,842", "2,108 · 62%". */
  figure: string;
  /** 0–100: draws the bar under the row; left out for a plain count row. */
  percent?: number;
}

interface BreakdownCardProps {
  title: string;
  rows: BreakdownRow[];
  /** Shown in place of the rows when the month has nothing to break down. */
  emptyTitle?: string;
}

/** The design's green ramp, from the largest share to the smallest. */
const RAMP_CLASSES = [
  "bg-primary-500",
  "bg-primary-500/70",
  "bg-primary-500/45",
  "bg-primary-500/25",
];

/**
 * A short list of label and figure rows. Rows with a share draw a 6 px
 * bar under them on one green ramp, darkest first; the figure beside each
 * label says the same thing in ink, so the shade is never the only
 * signal.
 */
const BreakdownCard = ({ title, rows, emptyTitle }: BreakdownCardProps) => (
  <Card>
    <CardHeader title={title} />
    {rows.length === 0 && emptyTitle ? (
      <EmptyState title={emptyTitle} />
    ) : (
      <ul className="space-y-3.5">
        {rows.map((row, rowPosition) => (
          <li key={row.key}>
            <p className="flex items-baseline justify-between gap-3 text-base">
              <span className="text-content">{row.label}</span>
              <span className="font-figure font-semibold tabular-nums text-content">
                {row.figure}
              </span>
            </p>
            {row.percent === undefined ? null : (
              <div
                role="progressbar"
                aria-label={`${row.label}: share of the month`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(row.percent)}
                className="mt-1.5 h-1.5 w-full overflow-hidden rounded-pill bg-line-soft"
              >
                <div
                  className={classNames(
                    "h-full rounded-pill",
                    RAMP_CLASSES[
                      Math.min(rowPosition, RAMP_CLASSES.length - 1)
                    ],
                  )}
                  style={{
                    width: `${Math.min(100, Math.max(0, row.percent))}%`,
                  }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    )}
  </Card>
);

export default BreakdownCard;
