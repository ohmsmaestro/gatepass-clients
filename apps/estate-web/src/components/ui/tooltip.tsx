import classNames from "classnames";
import { type ReactNode, useId } from "react";

interface TooltipProps {
  /** The words in the bubble: "on last Thursday", "34 entries". */
  text: string;
  children: ReactNode;
  /** Which side of the content the bubble opens on. */
  placement?: "top" | "bottom";
  className?: string;
}

/**
 * A dark bubble shown while its content is hovered or holds focus
 * (`role="tooltip"`, linked with `aria-describedby`): the "+12%" chip and
 * the chart bars of 160 · Overview. It never carries the only copy of
 * something a user must read.
 */
export const Tooltip = ({
  text,
  children,
  placement = "top",
  className,
}: TooltipProps) => {
  const tooltipId = useId();

  return (
    <span
      className={classNames("group/tooltip relative inline-flex", className)}
      aria-describedby={tooltipId}
    >
      {children}
      <span
        id={tooltipId}
        role="tooltip"
        className={classNames(
          "pointer-events-none absolute left-1/2 z-30 hidden -translate-x-1/2 whitespace-nowrap rounded-sm bg-ink px-2 py-1 text-tiny font-medium text-white shadow-toast group-focus-within/tooltip:block group-hover/tooltip:block",
          placement === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
        )}
      >
        {text}
      </span>
    </span>
  );
};
