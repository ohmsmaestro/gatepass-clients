import { Listbox } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import {
  Children,
  type ChangeEvent,
  type FocusEvent,
  Fragment,
  isValidElement,
  type ReactNode,
  type RefObject,
  type SelectHTMLAttributes,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  FIELD_BASE_CLASSES,
  type FieldDimension,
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
  /** Shows the grey "optional" tag after the label. */
  isOptional?: boolean;
  helperText?: string;
}

/** One `<option>` child, read into what the list needs. */
interface SelectOption {
  value: string;
  content: ReactNode;
  isDisabled: boolean;
}

interface OptionElementProps {
  value?: string | number | readonly string[];
  disabled?: boolean;
  children?: ReactNode;
}

/** The text of an option that carries no `value`, as the browser reads it. */
function textOfNode(node: ReactNode): string {
  return Children.toArray(node)
    .map((childNode) =>
      typeof childNode === "string" || typeof childNode === "number"
        ? String(childNode)
        : "",
    )
    .join("");
}

/** Reads the `<option>` children (through fragments) in the order written. */
function readOptions(children: ReactNode): SelectOption[] {
  const options: SelectOption[] = [];
  Children.forEach(children, (childNode) => {
    if (!isValidElement<OptionElementProps>(childNode)) {
      return;
    }
    if (childNode.type === Fragment) {
      options.push(...readOptions(childNode.props.children));
      return;
    }
    if (childNode.type !== "option") {
      return;
    }
    options.push({
      value:
        childNode.props.value === undefined
          ? textOfNode(childNode.props.children)
          : String(childNode.props.value),
      content: childNode.props.children,
      isDisabled: Boolean(childNode.props.disabled),
    });
  });
  return options;
}

const OPTION_ROW_HEIGHT_PIXELS = 36;
const OPTIONS_MAX_HEIGHT_PIXELS = 224;
const OPTIONS_GAP_PIXELS = 12;

interface SelectOptionsProps {
  isOpen: boolean;
  options: SelectOption[];
  buttonReference: RefObject<HTMLButtonElement>;
  dimension: FieldDimension;
}

/**
 * The open list. It drops below the field, or rises above it when the
 * window has no room below (the page-size select in a table footer).
 */
const SelectOptions = ({
  isOpen,
  options,
  buttonReference,
  dimension,
}: SelectOptionsProps) => {
  const [opensUpward, setOpensUpward] = useState(false);
  const optionCount = options.length;

  useLayoutEffect(() => {
    if (!isOpen || !buttonReference.current) {
      return;
    }
    const buttonBox = buttonReference.current.getBoundingClientRect();
    const listHeight =
      Math.min(
        optionCount * OPTION_ROW_HEIGHT_PIXELS,
        OPTIONS_MAX_HEIGHT_PIXELS,
      ) + OPTIONS_GAP_PIXELS;
    const roomBelow = window.innerHeight - buttonBox.bottom;
    setOpensUpward(roomBelow < listHeight && buttonBox.top > roomBelow);
  }, [isOpen, optionCount, buttonReference]);

  return (
    <Listbox.Options
      className={classNames(
        "absolute z-20 max-h-56 w-full min-w-max overflow-y-auto rounded-md border border-line bg-white py-1 shadow-overlay focus:outline-none",
        opensUpward ? "bottom-full mb-1" : "top-full mt-1",
      )}
    >
      {options.map((option) => (
        <Listbox.Option
          key={option.value}
          value={option.value}
          disabled={option.isDisabled}
          className={({ active, disabled }) =>
            classNames(
              "flex items-center justify-between gap-3 px-3 py-2",
              dimension === "xs" ? "text-sm" : "text-base",
              disabled
                ? "cursor-not-allowed text-content-muted"
                : "cursor-pointer text-content",
              active && "bg-line-soft",
            )
          }
        >
          {({ selected }) => (
            <>
              <span
                className={classNames(
                  "whitespace-nowrap",
                  selected && "font-semibold",
                )}
              >
                {option.content}
              </span>
              {selected ? (
                <CheckIcon
                  className="h-4 w-4 shrink-0 text-primary-500"
                  aria-hidden="true"
                />
              ) : null}
            </>
          )}
        </Listbox.Option>
      ))}
    </Listbox.Options>
  );
};

/**
 * The select on Headless UI's `Listbox` (EST-007). It keeps the native
 * select's API so call sites do not change: `<option>` children, `value`,
 * and `onChange` / `onBlur` called with an event whose `target` carries
 * `name`, `id` and `value` (what Formik's `getFieldProps` reads). Arrow
 * keys, Home / End and typing move through the list, Enter or Space
 * chooses, Escape closes; the label names the button for screen readers.
 * Same height, border and focus ring as `Input`.
 */
export const Select = ({
  id,
  className,
  dimension = "md",
  variant = "primary",
  error,
  label,
  isLabelHidden = false,
  isRequired = false,
  isOptional = false,
  helperText,
  children,
  name,
  value,
  disabled = false,
  onChange,
  onBlur,
  autoFocus,
}: SelectProps) => {
  const hasError = Boolean(error) || variant === "danger";
  const wrapperReference = useRef<HTMLDivElement>(null);
  const buttonReference = useRef<HTMLButtonElement>(null);
  const options = readOptions(children);
  const chosenValue = value === undefined ? "" : String(value);
  const chosenOption =
    options.find((option) => option.value === chosenValue) ?? null;
  /** An empty-valued choice ("Choose a street") reads as a placeholder. */
  const isPlaceholderShown = chosenOption === null || chosenValue === "";

  /** Calls a native-select handler with the parts of the event it reads. */
  function eventFor<SelectEvent>(nextValue: string): SelectEvent {
    const target = { name, id, value: nextValue, type: "select-one" };
    return { type: "change", target, currentTarget: target } as SelectEvent;
  }

  /** The field is left when focus moves outside the button and its list. */
  function leaveField(focusEvent: FocusEvent<HTMLDivElement>) {
    const nextFocused = focusEvent.relatedTarget;
    if (
      nextFocused instanceof Node &&
      wrapperReference.current?.contains(nextFocused)
    ) {
      return;
    }
    onBlur?.(eventFor<FocusEvent<HTMLSelectElement>>(chosenValue));
  }

  return (
    <Listbox
      as="div"
      className={className}
      value={chosenValue}
      disabled={disabled}
      onChange={(nextValue: string) =>
        onChange?.(eventFor<ChangeEvent<HTMLSelectElement>>(nextValue))
      }
    >
      {({ open }) => (
        <>
          {label ? (
            <Listbox.Label
              className={classNames(
                "block text-sm font-semibold text-content-label",
                isLabelHidden && "sr-only",
              )}
            >
              {label}
              {isRequired ? (
                <>
                  <span
                    className="ml-0.5 text-danger-strong"
                    aria-hidden="true"
                  >
                    *
                  </span>
                  <span className="sr-only"> (required)</span>
                </>
              ) : null}
              {isOptional ? (
                <span className="ml-1 font-normal text-content-muted">
                  optional
                </span>
              ) : null}
            </Listbox.Label>
          ) : null}
          <div
            ref={wrapperReference}
            onBlur={leaveField}
            className={classNames(
              "relative",
              label && !isLabelHidden && "mt-1.5",
            )}
          >
            <Listbox.Button
              ref={buttonReference}
              id={id}
              name={name}
              autoFocus={autoFocus}
              aria-invalid={hasError || undefined}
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
                fieldDimensionClasses[dimension],
                "relative pr-9 text-left",
                open &&
                  !hasError &&
                  "border-primary-500 ring-[3px] ring-primary-100",
              )}
            >
              <span
                className={classNames(
                  "block truncate",
                  isPlaceholderShown && !disabled && "text-content-muted",
                )}
              >
                {chosenOption ? chosenOption.content : "\u00A0"}
              </span>
              <ChevronDownIcon
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted"
                aria-hidden="true"
              />
            </Listbox.Button>
            <SelectOptions
              isOpen={open}
              options={options}
              buttonReference={buttonReference}
              dimension={dimension}
            />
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
        </>
      )}
    </Listbox>
  );
};
