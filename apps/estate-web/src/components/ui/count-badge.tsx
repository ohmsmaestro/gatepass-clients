import classNames from "classnames";

interface CountBadgeProps {
  count: number;
  /** red = urgent count, amber = warning count, grey = informational count. */
  variant: "danger" | "warning" | "neutral";
  /** What is counted, for screen readers: "open incidents". */
  label: string;
}

/** Sidebar count. Hidden at zero. */
export const CountBadge = ({ count, variant, label }: CountBadgeProps) => {
  if (count <= 0) {
    return null;
  }
  return (
    <span
      className={classNames(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-pill px-1.5 font-figure text-tiny font-semibold tabular-nums",
        {
          "bg-danger-badge text-white": variant === "danger",
          "bg-warning-bg text-warning-fg": variant === "warning",
          "bg-neutral-badge text-neutral-fg": variant === "neutral",
        },
      )}
    >
      {count}
      <span className="sr-only"> {label}</span>
    </span>
  );
};
