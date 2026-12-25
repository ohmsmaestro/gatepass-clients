/** not designed: the "One house" picker of 196 · Announcements (WebAnnouncements.dc.html) */
import { Combobox } from "@headlessui/react";
import classNames from "classnames";
import debounce from "lodash/debounce";
import { useEffect, useMemo, useState } from "react";
import { getUnitsApi } from "@/api/units";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { FIELD_BASE_CLASSES, fieldStateClasses } from "@/components/ui/input";

/** The house an announcement goes to, as the composer holds it. */
export interface PickedHouse {
  id: string;
  /** "House 12" */
  label: string;
  street: string;
  /** People living there; `null` while the platform has not said. */
  people: number | null;
}

interface HousePickerProps {
  id: string;
  pickedHouse: PickedHouse | null;
  onChange: (pickedHouse: PickedHouse) => void;
  onBlur: () => void;
  error?: string;
}

const SEARCH_DEBOUNCE_MILLISECONDS = 300;
const NO_STREET = "";

/**
 * Finds one house by its label (`GET /estate/units?q=`). Every unit is
 * offered; a house nobody lives in is listed as "vacant" and reaches no
 * one.
 */
const HousePicker = ({
  id,
  pickedHouse,
  onChange,
  onBlur,
  error,
}: HousePickerProps) => {
  const [search, setSearch] = useState("");
  const applySearch = useMemo(
    () => debounce(setSearch, SEARCH_DEBOUNCE_MILLISECONDS),
    [],
  );
  useEffect(() => () => applySearch.cancel(), [applySearch]);

  const unitsRequest = useFetcher(getUnitsApi, {
    tab: "ALL" as const,
    streetId: NO_STREET,
    search,
    noLandlord: false,
    page: 1,
  });
  const offeredUnits = unitsRequest.response?.items ?? [];

  const emptyText = unitsRequest.error
    ? "We couldn’t load the houses. Type to try again."
    : unitsRequest.response === undefined
      ? "Loading houses…"
      : "No house matches.";

  return (
    <Combobox
      as="div"
      by="id"
      value={pickedHouse}
      onChange={(chosenHouse: PickedHouse | null) => {
        if (chosenHouse) {
          onChange(chosenHouse);
        }
      }}
      className="relative"
    >
      <Combobox.Label className="block text-sm font-semibold text-content-label">
        House{" "}
        <span aria-hidden="true" className="text-danger-strong">
          *
        </span>
      </Combobox.Label>
      <Combobox.Button as="div" className="mt-1.5">
        <Combobox.Input
          id={id}
          autoComplete="off"
          aria-required="true"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder="Search houses…"
          displayValue={(shownHouse: PickedHouse | null) =>
            shownHouse ? `${shownHouse.label} · ${shownHouse.street}` : ""
          }
          onChange={(event) => applySearch(event.target.value.trim())}
          onBlur={onBlur}
          className={classNames(
            FIELD_BASE_CLASSES,
            fieldStateClasses(Boolean(error)),
            "h-field px-3 text-base",
          )}
        />
      </Combobox.Button>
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
                people: unitRow.tenant?.people ?? 0,
              }}
              className={({ active }) =>
                classNames(
                  "flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-base text-content",
                  active && "bg-line-soft",
                )
              }
            >
              <span>
                <span className="font-medium">{unitRow.label}</span>
                <span className="text-content-secondary">
                  {" "}
                  · {unitRow.street}
                </span>
              </span>
              <span className="shrink-0 text-sm text-content-muted">
                {unitRow.tenant ? (unitRow.tenant.name ?? "") : "vacant"}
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
      ) : null}
    </Combobox>
  );
};

export default HousePicker;
