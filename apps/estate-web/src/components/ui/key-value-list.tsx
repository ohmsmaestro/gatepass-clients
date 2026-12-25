import classNames from "classnames";
import type { ReactNode } from "react";

export interface KeyValueItem {
  label: string;
  /** Text, a badge or a link. */
  value: ReactNode;
}

interface KeyValueListProps {
  items: KeyValueItem[];
  /** `panel` is the grey summary box of the success modals (188 · Invite sent). */
  variant?: "plain" | "panel";
  className?: string;
}

/**
 * Label / value rows with hairline dividers (182 · House 12 — unit detail:
 * "Unit", "Money", "Gate access").
 */
export const KeyValueList = ({
  items,
  variant = "plain",
  className,
}: KeyValueListProps) => (
  <dl
    className={classNames(
      variant === "panel" && "rounded-xl bg-paper px-4 py-1",
      className,
    )}
  >
    {items.map((item) => (
      <div
        key={item.label}
        className="flex items-start justify-between gap-4 border-b border-line-soft py-2.5 text-base last:border-b-0"
      >
        <dt className="shrink-0 text-content-secondary">{item.label}</dt>
        <dd className="min-w-0 text-right font-medium text-content">
          {item.value}
        </dd>
      </div>
    ))}
  </dl>
);
