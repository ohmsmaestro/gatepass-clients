import { Listbox } from "@headlessui/react";
import { CheckIcon, ChevronRightIcon } from "@heroicons/react/20/solid";
import classNames from "classnames";

export interface ValueMenuOption<OptionValue extends string | number> {
  value: OptionValue;
  label: string;
}

interface ValueMenuProps<OptionValue extends string | number> {
  value: OptionValue;
  onChange: (value: OptionValue) => void;
  options: ValueMenuOption<OptionValue>[];
  /** Id of the element that names the setting (the row title). */
  labelledBy: string;
  disabled?: boolean;
}

/**
 * The design's value chip (200 · Settings — Visitor rules): the chosen
 * value with a chevron, opening a small menu of the allowed values.
 */
export const ValueMenu = <OptionValue extends string | number>({
  value,
  onChange,
  options,
  labelledBy,
  disabled = false,
}: ValueMenuProps<OptionValue>) => {
  const selectedOption = options.find((option) => option.value === value);

  return (
    <Listbox value={value} onChange={onChange} disabled={disabled}>
      <div className="relative shrink-0">
        <Listbox.Button
          aria-labelledby={labelledBy}
          className="inline-flex h-chip items-center gap-1 whitespace-nowrap rounded border border-line bg-white pl-3 pr-2 text-base font-medium text-content hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-paper disabled:text-content-secondary"
        >
          {selectedOption?.label ?? String(value)}
          <ChevronRightIcon
            className="h-4 w-4 text-content-muted"
            aria-hidden="true"
          />
        </Listbox.Button>
        <Listbox.Options className="absolute right-0 z-20 mt-1 max-h-64 min-w-[160px] overflow-y-auto rounded-md border border-line bg-white py-1 shadow-overlay focus:outline-none">
          {options.map((option) => (
            <Listbox.Option
              key={option.value}
              value={option.value}
              className={({ active }) =>
                classNames(
                  "flex cursor-pointer items-center justify-between gap-3 whitespace-nowrap px-3 py-1.5 text-base text-content",
                  active && "bg-paper-hover",
                )
              }
            >
              {({ selected }) => (
                <>
                  <span className={classNames(selected && "font-semibold")}>
                    {option.label}
                  </span>
                  {selected ? (
                    <CheckIcon
                      className="h-4 w-4 text-primary-500"
                      aria-hidden="true"
                    />
                  ) : null}
                </>
              )}
            </Listbox.Option>
          ))}
        </Listbox.Options>
      </div>
    </Listbox>
  );
};
