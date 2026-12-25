import classNames from "classnames";

interface ProgressBarProps {
  /** 0–100; values outside are clamped. */
  percent: number;
  /** What is measured, for assistive technology: "Service charge · Q1 paid". */
  label: string;
  tone?: "primary" | "warning" | "danger";
  className?: string;
}

const FILL_CLASSES: Record<NonNullable<ProgressBarProps["tone"]>, string> = {
  primary: "bg-primary-500",
  warning: "bg-warning-strong",
  danger: "bg-danger-strong",
};

/** The design's 4 px track and fill ("Collections" on 160 · Overview). */
export const ProgressBar = ({
  percent,
  label,
  tone = "primary",
  className,
}: ProgressBarProps) => {
  const shownPercent = Math.min(100, Math.max(0, percent));

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shownPercent)}
      className={classNames(
        "h-1 w-full overflow-hidden rounded-pill bg-line-soft",
        className,
      )}
    >
      <div
        className={classNames("h-full rounded-pill", FILL_CLASSES[tone])}
        style={{ width: `${shownPercent}%` }}
      />
    </div>
  );
};
