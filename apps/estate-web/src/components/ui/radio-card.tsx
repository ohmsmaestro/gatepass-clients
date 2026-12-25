import { RadioGroup } from "@headlessui/react";
import classNames from "classnames";

export interface RadioCardOption<OptionValue extends string> {
  value: OptionValue;
  title: string;
  description?: string;
  disabled?: boolean;
}

interface RadioCardGroupProps<OptionValue extends string> {
  label: string;
  isRequired?: boolean;
  value: OptionValue | "";
  onChange: (value: OptionValue) => void;
  options: RadioCardOption<OptionValue>[];
  error?: string;
  /**
   * `row` puts short options side by side; `column` stacks them; `grid`
   * is two equal columns (the 2 × 2 outcomes of 170 · close incident).
   */
  variant?: "column" | "row" | "grid";
  disabled?: boolean;
}

/**
 * Single-choice cards: title and description, the chosen one with a green
 * border and tint (202 · Settings — Invite team member). Arrow keys move
 * between the cards.
 */
export const RadioCardGroup = <OptionValue extends string>({
  label,
  isRequired = false,
  value,
  onChange,
  options,
  error,
  variant = "column",
  disabled = false,
}: RadioCardGroupProps<OptionValue>) => (
  <RadioGroup
    value={value === "" ? null : value}
    onChange={onChange}
    disabled={disabled}
  >
    <RadioGroup.Label className="block text-sm font-semibold text-content-label">
      {label}
      {isRequired ? (
        <span className="ml-0.5 text-danger-strong" aria-hidden="true">
          *
        </span>
      ) : null}
    </RadioGroup.Label>
    <div
      className={classNames(
        "mt-1.5 gap-2",
        variant === "grid" ? "grid grid-cols-2" : "flex",
        variant === "column" && "flex-col",
        variant === "row" && "flex-wrap",
      )}
    >
      {options.map((option) => (
        <RadioGroup.Option
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={({ checked, disabled: isOptionDisabled }) =>
            classNames(
              "flex items-start gap-2.5 rounded border px-3 py-2.5 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
              variant === "row" && "min-w-[140px] flex-1",
              checked
                ? "border-primary-500 bg-primary-50"
                : "border-line bg-white",
              isOptionDisabled
                ? "cursor-not-allowed opacity-50"
                : "cursor-pointer hover:border-primary-300",
            )
          }
        >
          {({ checked }) => (
            <>
              <span
                aria-hidden="true"
                className={classNames(
                  "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-pill border",
                  checked
                    ? "border-primary-500 bg-primary-500"
                    : "border-line-dashed bg-white",
                )}
              >
                {checked ? (
                  <span className="h-1.5 w-1.5 rounded-pill bg-white" />
                ) : null}
              </span>
              <span className="min-w-0">
                <RadioGroup.Label
                  as="span"
                  className="block font-semibold text-content"
                >
                  {option.title}
                </RadioGroup.Label>
                {option.description ? (
                  <RadioGroup.Description
                    as="span"
                    className="block text-sm text-content-secondary"
                  >
                    {option.description}
                  </RadioGroup.Description>
                ) : null}
              </span>
            </>
          )}
        </RadioGroup.Option>
      ))}
    </div>
    {error ? (
      <p role="alert" className="mt-1.5 text-sm text-danger-fg">
        {error}
      </p>
    ) : null}
  </RadioGroup>
);
