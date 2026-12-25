/** 187 · Landlords — invite landlord (WebInviteLandlord.dc.html): "Units they own". */
import { Combobox } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/20/solid";
import classNames from "classnames";
import debounce from "lodash/debounce";
import { useEffect, useMemo, useRef, useState } from "react";
import { getUnitsWithoutLandlordApi } from "@/api/units";
import { useFetcher } from "@/components/hooks/use-fetcher";

/** A unit as the picker holds it: "House 40 · Cedar Road". */
export interface PickedUnit {
  id: string;
  label: string;
  street: string;
}

interface UnitPickerProps {
  id: string;
  /** The field's label; "Units they own" on the invite. */
  label?: string;
  /** Asks for the units only while the invite modal is open. */
  isActive: boolean;
  pickedUnits: PickedUnit[];
  onChange: (pickedUnits: PickedUnit[]) => void;
  onBlur: () => void;
  error?: string;
}

const SEARCH_DEBOUNCE_MILLISECONDS = 300;

/**
 * Chips of the chosen units and a search over the units with no landlord
 * (`GET /estate/units?noLandlord=true`). A unit has one landlord, so units
 * that already have one are never offered.
 */
const UnitPicker = ({
  id,
  label = "Units they own",
  isActive,
  pickedUnits,
  onChange,
  onBlur,
  error,
}: UnitPickerProps) => {
  const inputReference = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const applySearch = useMemo(
    () => debounce(setSearch, SEARCH_DEBOUNCE_MILLISECONDS),
    [],
  );
  useEffect(() => () => applySearch.cancel(), [applySearch]);

  const unitsRequest = useFetcher(
    getUnitsWithoutLandlordApi,
    { search, isPickerOpen: isActive },
    ["isPickerOpen"],
  );

  const pickedUnitIds = pickedUnits.map((pickedUnit) => pickedUnit.id);
  const offeredUnits = (unitsRequest.response?.items ?? []).filter(
    (unitRow) => !pickedUnitIds.includes(unitRow.id),
  );

  function changePickedUnits(chosenUnits: PickedUnit[]) {
    onChange(chosenUnits);
    // The typed text is used up by the choice.
    if (inputReference.current) {
      inputReference.current.value = "";
    }
    applySearch.cancel();
    setSearch("");
  }

  function removeUnit(unitId: string) {
    onChange(pickedUnits.filter((pickedUnit) => pickedUnit.id !== unitId));
  }

  const emptyText = unitsRequest.error
    ? "We couldn’t load the units. Type to try again."
    : unitsRequest.response === undefined
      ? "Loading units…"
      : search
        ? "No unit without a landlord matches."
        : pickedUnits.length > 0
          ? "No other unit is waiting for a landlord."
          : "Every unit already has a landlord.";

  return (
    <Combobox
      as="div"
      multiple
      by="id"
      value={pickedUnits}
      onChange={changePickedUnits}
      className="relative"
    >
      <Combobox.Label className="text-sm font-semibold text-content-label">
        {label}{" "}
        <span aria-hidden="true" className="text-danger-fg">
          *
        </span>
      </Combobox.Label>
      <div
        className={classNames(
          "mt-1.5 flex min-h-[38px] flex-wrap items-center gap-1.5 rounded border bg-white px-2 py-1 focus-within:ring-2 focus-within:ring-focus",
          error
            ? "border-danger-fg"
            : "border-line focus-within:border-primary-500",
        )}
      >
        {pickedUnits.map((pickedUnit) => (
          <span
            key={pickedUnit.id}
            className="inline-flex h-7 items-center gap-1 rounded-sm bg-line-soft pl-2 pr-1 text-base font-medium text-content"
          >
            {pickedUnit.label} · {pickedUnit.street}
            <button
              type="button"
              aria-label={`Remove ${pickedUnit.label}`}
              onClick={() => removeUnit(pickedUnit.id)}
              className="inline-flex h-5 w-5 items-center justify-center rounded-xs text-content-secondary hover:bg-line hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <XMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </span>
        ))}
        <Combobox.Button as="div" className="min-w-[140px] flex-1">
          <Combobox.Input
            id={id}
            ref={inputReference}
            autoComplete="off"
            aria-required="true"
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-${error ? "error" : "helper"}`}
            placeholder={
              pickedUnits.length > 0 ? "Add another unit…" : "Search units…"
            }
            onChange={(event) => applySearch(event.target.value.trim())}
            onBlur={onBlur}
            className="h-7 w-full border-0 bg-transparent p-0 px-1 text-base text-content placeholder:text-content-muted focus:outline-none focus:ring-0"
          />
        </Combobox.Button>
      </div>
      <Combobox.Options className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-line bg-white py-1 shadow-overlay focus:outline-none">
        {offeredUnits.length === 0 ? (
          <p className="px-3 py-2 text-base text-content-secondary">
            {emptyText}
          </p>
        ) : (
          offeredUnits.map((unitRow) => (
            <Combobox.Option
              key={unitRow.id}
              value={{
                id: unitRow.id,
                label: unitRow.label,
                street: unitRow.street,
              }}
              className={({ active }) =>
                classNames(
                  "cursor-pointer px-3 py-2 text-base text-content",
                  active && "bg-line-soft",
                )
              }
            >
              <span className="font-medium">{unitRow.label}</span>
              <span className="text-content-secondary">
                {" "}
                · {unitRow.street}
              </span>
            </Combobox.Option>
          ))
        )}
      </Combobox.Options>
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-sm text-danger-fg"
        >
          {error}
        </p>
      ) : (
        <p id={`${id}-helper`} className="mt-1.5 text-sm text-content-muted">
          Only units with no landlord are listed
        </p>
      )}
    </Combobox>
  );
};

export default UnitPicker;
