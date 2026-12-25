import classNames from "classnames";
import type { InputHTMLAttributes, ReactNode } from "react";

export type FieldDimension = "xs" | "sm" | "md" | "lg" | "xl";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  className?: string;
  /** `md` is the design's 38 px field. */
  dimension: FieldDimension;
  variant?: "primary" | "danger";
  error?: string;
  label?: string;
  isRequired?: boolean;
  /** Shows the grey "optional" tag after the label. */
  isOptional?: boolean;
  helperText?: string;
  /** Fixed prefix box, e.g. "+234" or "₦". */
  prefix?: string;
  leftSlot?: () => ReactNode;
  rightSlot?: () => ReactNode;
}

export const fieldDimensionClasses: Record<FieldDimension, string> = {
  xs: "h-7 px-2 text-sm",
  sm: "h-chip px-2.5 text-base",
  md: "h-field px-3 text-base",
  lg: "h-11 px-3.5 text-md",
  xl: "h-12 px-4 text-md",
};

export function fieldStateClasses(hasError: boolean): string {
  return hasError
    ? "border-danger-badge focus:border-danger-strong focus:ring-danger-bg"
    : "border-line focus:border-primary-500 focus:ring-primary-100";
}

export const FIELD_BASE_CLASSES =
  "block w-full rounded border bg-white text-content placeholder:text-content-muted focus:outline-none focus:ring-[3px] disabled:cursor-not-allowed disabled:bg-paper disabled:text-content-muted";

interface FieldLabelProps {
  htmlFor: string;
  label: string;
  isRequired?: boolean;
  isOptional?: boolean;
}

export const FieldLabel = ({
  htmlFor,
  label,
  isRequired = false,
  isOptional = false,
}: FieldLabelProps) => (
  <label
    htmlFor={htmlFor}
    className="block text-sm font-semibold text-content-label"
  >
    {label}
    {isRequired ? (
      <span className="ml-0.5 text-danger-strong" aria-hidden="true">
        *
      </span>
    ) : null}
    {isOptional ? (
      <span className="ml-1 font-normal text-content-muted">optional</span>
    ) : null}
  </label>
);

const Input = ({
  id,
  className,
  dimension,
  variant = "primary",
  error,
  label,
  isRequired = false,
  isOptional = false,
  helperText,
  prefix,
  leftSlot,
  rightSlot,
  ...otherProps
}: InputProps) => {
  const hasError = Boolean(error) || variant === "danger";
  const describedBy = error
    ? `${id}-error-description`
    : helperText
      ? `${id}-helper-text`
      : undefined;

  const inputClasses = classNames(
    FIELD_BASE_CLASSES,
    fieldStateClasses(hasError),
    fieldDimensionClasses[dimension],
    {
      "pl-9": leftSlot !== undefined,
      "pr-9": rightSlot !== undefined,
      "rounded-l-none": prefix !== undefined,
    },
  );

  return (
    <div className={className}>
      {label ? (
        <FieldLabel
          htmlFor={id}
          label={label}
          isRequired={isRequired}
          isOptional={isOptional}
        />
      ) : null}
      <div className={classNames("relative flex", label && "mt-1.5")}>
        {prefix ? (
          <span className="inline-flex shrink-0 items-center rounded-l border border-r-0 border-line bg-paper px-3 text-base text-content-secondary">
            {prefix}
          </span>
        ) : null}
        <div className="relative w-full">
          <input
            id={id}
            required={isRequired}
            aria-invalid={hasError}
            aria-describedby={describedBy}
            className={inputClasses}
            {...otherProps}
          />
          {leftSlot ? (
            <div className="pointer-events-none absolute inset-y-0 left-0 inline-flex items-center pl-3 text-content-muted">
              {leftSlot()}
            </div>
          ) : null}
          {rightSlot ? (
            <div className="absolute inset-y-0 right-0 inline-flex items-center pr-1.5">
              {rightSlot()}
            </div>
          ) : null}
        </div>
      </div>
      {error ? (
        <p
          id={`${id}-error-description`}
          className="mt-1.5 text-sm text-danger-fg"
        >
          {error}
        </p>
      ) : helperText ? (
        <p
          id={`${id}-helper-text`}
          className="mt-1.5 text-sm text-content-muted"
        >
          {helperText}
        </p>
      ) : null}
    </div>
  );
};

export default Input;
