/** not designed: the "One house" picker of 196 · Announcements (WebAnnouncements.dc.html) */
import { useState } from "react";
import { getUnitsApi } from "@/api/units";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { Combobox } from "@/components/ui/combobox";

/** The house an announcement goes to, as the composer holds it. */
export interface PickedHouse {
  id: string;
  /** "House 12" */
  label: string;
  street: string;
  /** People living there; `null` while the platform has not said. */
  people: number | null;
}

/** A house as the list offers it: with who lives there, or "vacant". */
interface OfferedHouse extends PickedHouse {
  occupantText: string;
}

interface HousePickerProps {
  id: string;
  pickedHouse: PickedHouse | null;
  onChange: (pickedHouse: PickedHouse) => void;
  onBlur: () => void;
  error?: string;
}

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

  const unitsRequest = useFetcher(getUnitsApi, {
    tab: "ALL" as const,
    streetId: NO_STREET,
    search,
    noLandlord: false,
    page: 1,
  });
  const offeredHouses = (unitsRequest.response?.items ?? []).map(
    (unitRow): OfferedHouse => ({
      id: unitRow.id,
      label: unitRow.label,
      street: unitRow.street,
      people: unitRow.tenant?.people ?? 0,
      occupantText: unitRow.tenant ? (unitRow.tenant.name ?? "") : "vacant",
    }),
  );
  // The chosen house is held without its occupant line.
  const shownHouse: OfferedHouse | null = pickedHouse
    ? { ...pickedHouse, occupantText: "" }
    : null;

  const emptyText = unitsRequest.error
    ? "We couldn’t load the houses. Type to try again."
    : unitsRequest.response === undefined
      ? "Loading houses…"
      : "No house matches.";

  return (
    <Combobox<OfferedHouse>
      id={id}
      label="House"
      isRequired
      value={shownHouse}
      onChange={({ id: houseId, label, street, people }) =>
        onChange({ id: houseId, label, street, people })
      }
      options={offeredHouses}
      onSearchChange={setSearch}
      optionLabel={(house) => `${house.label} · ${house.street}`}
      renderOption={(offeredHouse) => (
        <span className="flex items-baseline justify-between gap-3">
          <span>
            <span className="font-medium">{offeredHouse.label}</span>
            <span className="text-content-secondary">
              {" "}
              · {offeredHouse.street}
            </span>
          </span>
          <span className="shrink-0 text-sm text-content-muted">
            {offeredHouse.occupantText}
          </span>
        </span>
      )}
      emptyText={emptyText}
      placeholder="Search houses…"
      error={error}
      onBlur={onBlur}
    />
  );
};

export default HousePicker;
