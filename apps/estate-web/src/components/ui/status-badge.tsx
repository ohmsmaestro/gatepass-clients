import classNames from "classnames";
import {
  type StatusTone,
  statusLabel,
  statusTone,
  toneClasses,
  toneDotClasses,
} from "@/utils/functions/status";

interface StatusBadgeProps {
  /** Backend status literal, e.g. "CHECKED_IN". */
  status: string;
  /** Text shown; defaults to the status in sentence case. Always rendered. */
  label?: string;
  /** Overrides the tone mapped from the status. */
  tone?: StatusTone;
  /** Leading dot, as on live and presence badges. */
  hasDot?: boolean;
  className?: string;
}

/**
 * The Gatepass badge: a tinted pill with darker text in the same hue
 * (success, warning, danger, info, purple, neutral). Colour is never the
 * only signal: the label is always shown.
 */
export const StatusBadge = ({
  status,
  label,
  tone,
  hasDot = false,
  className,
}: StatusBadgeProps) => {
  const badgeTone = tone ?? statusTone(status);
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2 py-0.5 text-sm font-medium",
        toneClasses(badgeTone),
        className,
      )}
    >
      {hasDot ? (
        <span
          className={classNames(
            "h-1.5 w-1.5 rounded-pill",
            toneDotClasses(badgeTone),
          )}
          aria-hidden="true"
        />
      ) : null}
      {label ?? statusLabel(status)}
    </span>
  );
};
