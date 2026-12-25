import type { ReactNode } from "react";

export interface SummaryRow {
  label: string;
  value: ReactNode;
  /** Draws the value in the heavier weight, as the request reference. */
  isStrong?: boolean;
}

interface SummaryCardProps {
  rows: SummaryRow[];
}

/** Key and value rows on a white card with a 16 px radius. */
const SummaryCard = ({ rows }: SummaryCardProps) => (
  <dl className="rounded-2xl border border-line bg-white px-4">
    {rows.map((summaryRow) => (
      <div
        key={summaryRow.label}
        className="flex items-baseline justify-between gap-4 border-b border-line-soft py-3 text-base last:border-b-0"
      >
        <dt className="shrink-0 text-content-secondary">{summaryRow.label}</dt>
        <dd
          className={
            summaryRow.isStrong
              ? "min-w-0 break-words text-right font-bold text-content"
              : "min-w-0 break-words text-right font-medium text-content"
          }
        >
          {summaryRow.value}
        </dd>
      </div>
    ))}
  </dl>
);

export default SummaryCard;
