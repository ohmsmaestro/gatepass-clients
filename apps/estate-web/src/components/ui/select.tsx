import { ChevronDownIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { SelectHTMLAttributes } from "react";
import {
  FIELD_BASE_CLASSES,
  type FieldDimension,
  FieldLabel,
  fieldDimensionClasses,
  fieldStateClasses,
} from "./input";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  className?: string;
  dimension?: FieldDimension;
  variant?: "primary" | "danger";
  error?: string;
  /** Always rendered; pass `isLabelHidden` to hide it visually only. */
  label?: string;
  isLabelHidden?: boolean;
  isRequired?: boolean;
}

/** Native select with the design's chevron; same height and focus as `Input`. */
export const Select = ({
  id,
  className,
  dimension = "md",
  variant = "primary",
  error,
  label,
  isLabelHidden = false,
  isRequired = false,
  children,
  ...otherProps
}: SelectProps) => {
  const hasError = Boolean(error) || variant === "danger";

  return (
    <div className={className}>
      {label ? (
        <div className={classNames(isLabelHidden && "sr-only")}>
          <FieldLabel htmlFor={id} label={label} isRequired={isRequired} />
        </div>
      ) : null}
      <div
        className={classNames("relative", label && !isLabelHidden && "mt-1.5")}
      >
        <select
          id={id}
          required={isRequired}
          aria-invalid={hasError}
          aria-describedby={error ? `${id}-error-description` : undefined}
          className={classNames(
            FIELD_BASE_CLASSES,
            fieldStateClasses(hasError),
            fieldDimensionClasses[dimension],
            "appearance-none pr-9",
          )}
          {...otherProps}
        >
          {children}
        </select>
        <ChevronDownIcon
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted"
          aria-hidden="true"
        />
      </div>
      {error ? (
        <p
          id={`${id}-error-description`}
          className="mt-1.5 text-sm text-danger-fg"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
};
