import { Combobox as HeadlessCombobox } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/20/solid";
import classNames from "classnames";
import debounce from "lodash/debounce";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { FIELD_BASE_CLASSES, fieldStateClasses } from "./input";

/** What every option needs: a stable id the choice is compared by. */
export interface ComboboxOption {
  id: string;
}

interface ComboboxBaseProps<Option extends ComboboxOption> {
  id: string;
  label: string;
  isRequired?: boolean;
  /** Shows the grey "optional" tag after the label. */
  isOptional?: boolean;
  /** The options offered for the text typed so far. */
  options: Option[];
  /**
   * The typed text, trimmed, after a short pause: the caller loads the
   * options that match it. Empty again once an option is chosen.
   */
  onSearchChange: (searchText: string) => void;
  /** The words of an option in the field and on a chip: "House 40 · Cedar Road". */
  optionLabel: (option: Option) => string;
  /** How an option is drawn in the list; `optionLabel` when left out. */
  renderOption?: (option: Option) => ReactNode;
  /** Shown in the list when there is nothing to offer ("Loading units…"). */
  emptyText: string;
  placeholder?: string;
  helperText?: string;
  error?: string;
  onBlur?: () => void;
  className?: string;
}

interface SingleComboboxProps<
  Option extends ComboboxOption,
> extends ComboboxBaseProps<Option> {
  isMultiple?: false;
  value: Option | null;
  onChange: (chosenOption: Option) => void;
}

interface MultipleComboboxProps<
  Option extends ComboboxOption,
> extends ComboboxBaseProps<Option> {
  /** Many choices, drawn as removable chips in front of the search. */
  isMultiple: true;
  value: Option[];
  onChange: (chosenOptions: Option[]) => void;
  /** Placeholder once at least one option is chosen: "Add another unit…". */
  placeholderWithChoices?: string;
}

export type ComboboxProps<Option extends ComboboxOption> =
  SingleComboboxProps<Option> | MultipleComboboxProps<Option>;

const SEARCH_DEBOUNCE_MILLISECONDS = 300;

/** Options are the same choice when their ids match. */
function isSameOption(
  firstOption: ComboboxOption | null,
  secondOption: ComboboxOption | null,
): boolean {
  return firstOption?.id === secondOption?.id;
}

const OPTIONS_CLASSES =
  "absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-line bg-white py-1 shadow-overlay focus:outline-none";

/**
 * A search-as-you-type picker on Headless UI's `Combobox` (EST-007): one
 * choice shown in the field, or, with `isMultiple`, many choices shown as
 * chips. Arrow keys move through the list, Enter chooses, Escape closes;
 * the label, the required mark, the helper and the error follow `Input`.
 * The options come from the caller, which loads them for the typed text.
 */
export const Combobox = <Option extends ComboboxOption>(
  props: ComboboxProps<Option>,
) => {
  const {
    id,
    label,
    isRequired = false,
    isOptional = false,
    options,
    onSearchChange,
    optionLabel,
    renderOption,
    emptyText,
    placeholder,
    helperText,
    error,
    onBlur,
    className,
  } = props;
  const inputReference = useRef<HTMLInputElement>(null);
  const latestSearchChange = useRef(onSearchChange);
  latestSearchChange.current = onSearchChange;
  const applySearch = useMemo(
    () =>
      debounce(
        (searchText: string) => latestSearchChange.current(searchText),
        SEARCH_DEBOUNCE_MILLISECONDS,
      ),
    [],
  );
  useEffect(() => () => applySearch.cancel(), [applySearch]);

  /** The typed text is used up by a choice. */
  function clearSearch() {
    applySearch.cancel();
    latestSearchChange.current("");
  }

  const describedBy = error
    ? `${id}-error-description`
    : helperText
      ? `${id}-helper-text`
      : undefined;

  const inputProps = {
    id,
    autoComplete: "off",
    "aria-required": isRequired,
    "aria-invalid": Boolean(error),
    "aria-describedby": describedBy,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      applySearch(event.target.value.trim()),
    onBlur,
  };

  const fieldLabel = (
    <HeadlessCombobox.Label className="block text-sm font-semibold text-content-label">
      {label}
      {isRequired ? (
        <span className="ml-0.5 text-danger-strong" aria-hidden="true">
          *
        </span>
      ) : null}
      {isOptional ? (
        <span className="ml-1 font-normal text-content-muted">optional</span>
      ) : null}
    </HeadlessCombobox.Label>
  );

  const optionList = (
    <HeadlessCombobox.Options className={OPTIONS_CLASSES}>
      {options.length === 0 ? (
        <p className="px-3 py-2 text-base text-content-secondary">
          {emptyText}
        </p>
      ) : (
        options.map((option) => (
          <HeadlessCombobox.Option
            key={option.id}
            value={option}
            className={({ active }) =>
              classNames(
                "cursor-pointer px-3 py-2 text-base text-content",
                active && "bg-line-soft",
              )
            }
          >
            {renderOption ? renderOption(option) : optionLabel(option)}
          </HeadlessCombobox.Option>
        ))
      )}
    </HeadlessCombobox.Options>
  );

  const fieldMessage = error ? (
    <p
      id={`${id}-error-description`}
      role="alert"
      className="mt-1.5 text-sm text-danger-fg"
    >
      {error}
    </p>
  ) : helperText ? (
    <p id={`${id}-helper-text`} className="mt-1.5 text-sm text-content-muted">
      {helperText}
    </p>
  ) : null;

  if (props.isMultiple) {
    const chosenOptions = props.value;
    const changeChosenOptions = props.onChange;
    return (
      <HeadlessCombobox
        as="div"
        multiple
        by={isSameOption}
        value={chosenOptions}
        onChange={(nextOptions: Option[]) => {
          changeChosenOptions(nextOptions);
          if (inputReference.current) {
            inputReference.current.value = "";
          }
          clearSearch();
        }}
        className={classNames("relative", className)}
      >
        {fieldLabel}
        <div
          className={classNames(
            "mt-1.5 flex min-h-[38px] flex-wrap items-center gap-1.5 rounded border bg-white px-2 py-1 focus-within:ring-2 focus-within:ring-focus",
            error
              ? "border-danger-fg"
              : "border-line focus-within:border-primary-500",
          )}
        >
          {chosenOptions.map((chosenOption) => (
            <span
              key={chosenOption.id}
              className="inline-flex h-7 items-center gap-1 rounded-sm bg-line-soft pl-2 pr-1 text-base font-medium text-content"
            >
              {optionLabel(chosenOption)}
              <button
                type="button"
                aria-label={`Remove ${optionLabel(chosenOption)}`}
                onClick={() =>
                  changeChosenOptions(
                    chosenOptions.filter(
                      (keptOption) => keptOption.id !== chosenOption.id,
                    ),
                  )
                }
                className="inline-flex h-5 w-5 items-center justify-center rounded-xs text-content-secondary hover:bg-line hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <XMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
          <HeadlessCombobox.Button as="div" className="min-w-[140px] flex-1">
            <HeadlessCombobox.Input
              {...inputProps}
              ref={inputReference}
              placeholder={
                chosenOptions.length > 0
                  ? (props.placeholderWithChoices ?? placeholder)
                  : placeholder
              }
              className="h-7 w-full border-0 bg-transparent p-0 px-1 text-base text-content placeholder:text-content-muted focus:outline-none focus:ring-0"
            />
          </HeadlessCombobox.Button>
        </div>
        {optionList}
        {fieldMessage}
      </HeadlessCombobox>
    );
  }

  const chooseOption = props.onChange;
  return (
    <HeadlessCombobox
      as="div"
      by={isSameOption}
      value={props.value}
      onChange={(chosenOption: Option | null) => {
        if (chosenOption) {
          chooseOption(chosenOption);
          clearSearch();
        }
      }}
      className={classNames("relative", className)}
    >
      {fieldLabel}
      <HeadlessCombobox.Button as="div" className="mt-1.5">
        <HeadlessCombobox.Input
          {...inputProps}
          placeholder={placeholder}
          displayValue={(shownOption: Option | null) =>
            shownOption ? optionLabel(shownOption) : ""
          }
          className={classNames(
            FIELD_BASE_CLASSES,
            fieldStateClasses(Boolean(error)),
            "h-field px-3 text-base",
          )}
        />
      </HeadlessCombobox.Button>
      {optionList}
      {fieldMessage}
    </HeadlessCombobox>
  );
};
