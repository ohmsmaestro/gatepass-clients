import { Listbox } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { PlusIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { ComponentType, SVGProps } from "react";

export interface FilterChipOption<OptionValue extends string> {
  value: OptionValue;
  label: string;
}

interface FilterChipMenuProps<OptionValue extends string> {
  /** What the chip filters, for assistive technology: "Person", "Area". */
  label: string;
  value: OptionValue;
  onChange: (value: OptionValue) => void;
  /** The first option is the unfiltered one ("Everyone", "All areas"). */
  options: FilterChipOption<OptionValue>[];
  /** Replaces the plus sign, e.g. a calendar on a date chip. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** Which edge of the chip the menu lines up with. */
  menuAlignment?: "left" | "right";
}

/**
 * The design's dashed filter chip (206 · Settings — Activity log): the
 * chosen value after a plus sign, opening a menu of the allowed values.
 * The dashed outline turns solid once the chip filters the list.
 */
export const FilterChipMenu = <OptionValue extends string>({
  label,
  value,
  onChange,
  options,
  icon: ChipIcon = PlusIcon,
  menuAlignment = "left",
}: FilterChipMenuProps<OptionValue>) => {
  const selectedOption = options.find((option) => option.value === value);
  const isFiltering = options[0] !== undefined && value !== options[0].value;

  return (
    <Listbox value={value} onChange={onChange}>
      <div className="relative shrink-0">
        <Listbox.Button
          aria-label={`${label}: ${selectedOption?.label ?? value}`}
          className={classNames(
            "inline-flex h-chip items-center gap-1.5 whitespace-nowrap rounded border bg-white px-2.5 text-base font-medium hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
            isFiltering
              ? "border-line text-content"
              : "border-dashed border-line-dashed text-content-secondary",
          )}
        >
          <ChipIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {selectedOption?.label ?? value}
        </Listbox.Button>
        <Listbox.Options
          className={classNames(
            "absolute z-20 mt-1 max-h-72 min-w-[180px] overflow-y-auto rounded-md border border-line bg-white py-1 shadow-overlay focus:outline-none",
            menuAlignment === "right" ? "right-0" : "left-0",
          )}
        >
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
