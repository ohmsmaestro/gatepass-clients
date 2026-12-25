import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  QuestionMarkCircleIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { ComponentType, ReactNode, SVGProps } from "react";

export type CalloutVariant = "info" | "success" | "warning" | "danger";

interface CalloutProps {
  variant: CalloutVariant;
  children: ReactNode;
  className?: string;
  /** Replaces the variant's icon, e.g. a lock on a privacy note. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
}

const CALLOUT_CLASSES: Record<CalloutVariant, string> = {
  info: "bg-info-bg text-info-fg",
  success: "bg-success-bg text-success-fg",
  warning: "bg-warning-bg text-warning-fg",
  danger: "bg-danger-bg text-danger-fg",
};

const CALLOUT_ICONS: Record<
  CalloutVariant,
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  info: QuestionMarkCircleIcon,
  success: CheckCircleIcon,
  warning: ExclamationTriangleIcon,
  danger: ExclamationCircleIcon,
};

/**
 * Inline callout: a tinted panel with an icon and a sentence, as the blue
 * note on 152 · Reset password. A danger or warning callout is announced
 * to screen readers when it appears.
 */
export const Callout = ({
  variant,
  children,
  className,
  icon,
}: CalloutProps) => {
  const CalloutIcon = icon ?? CALLOUT_ICONS[variant];
  const isUrgent = variant === "danger" || variant === "warning";

  return (
    <div
      role={isUrgent ? "alert" : "status"}
      className={classNames(
        "flex items-start gap-2.5 rounded-md px-3.5 py-3 text-base",
        CALLOUT_CLASSES[variant],
        className,
      )}
    >
      <CalloutIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
};
