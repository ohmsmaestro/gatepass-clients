import classNames from "classnames";
import type { TextareaHTMLAttributes } from "react";
import { FIELD_BASE_CLASSES, FieldLabel, fieldStateClasses } from "./input";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  id: string;
  className?: string;
  variant?: "primary" | "danger";
  error?: string;
  label?: string;
  isRequired?: boolean;
  /** Shows the grey "optional" tag after the label. */
  isOptional?: boolean;
  helperText?: string;
}

/**
 * Multi-line text with the label, focus ring and error line of `Input`
 * (191 · suspend access: "Note for Adaeze and the landlord").
 */
export const Textarea = ({
  id,
  className,
  variant = "primary",
  error,
  label,
  isRequired = false,
  isOptional = false,
  helperText,
  rows = 3,
  ...otherProps
}: TextareaProps) => {
  const hasError = Boolean(error) || variant === "danger";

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
      <textarea
        id={id}
        rows={rows}
        required={isRequired}
        aria-invalid={hasError}
        aria-describedby={
          error
            ? `${id}-error-description`
            : helperText
              ? `${id}-helper-text`
              : undefined
        }
        className={classNames(
          FIELD_BASE_CLASSES,
          fieldStateClasses(hasError),
          "min-h-[70px] resize-y px-3 py-2 text-base leading-5",
          label && "mt-1.5",
        )}
        {...otherProps}
      />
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
