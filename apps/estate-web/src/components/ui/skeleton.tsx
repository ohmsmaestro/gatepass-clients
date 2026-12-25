import classNames from "classnames";

interface SkeletonProps {
  className?: string;
}

/** A grey bar standing in for text or a control while its data loads. */
export const Skeleton = ({ className }: SkeletonProps) => (
  <span
    aria-hidden="true"
    className={classNames(
      "block animate-pulse rounded-sm bg-line-soft motion-reduce:animate-none",
      className,
    )}
  />
);

interface SkeletonRowsProps {
  /** How many rows to draw. */
  rows: number;
  /** Announced to screen readers in place of the bars. */
  label: string;
}

/** Stacked rows of bars for a list, a table body or a form section. */
export const SkeletonRows = ({ rows, label }: SkeletonRowsProps) => (
  <div role="status" className="space-y-4 py-1">
    <span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, rowNumber) => (
      <div key={rowNumber} className="flex items-center gap-4">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-4 w-1/4" />
        <Skeleton className="ml-auto h-4 w-16" />
      </div>
    ))}
  </div>
);
