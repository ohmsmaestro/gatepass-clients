/** 187 · Landlords — invite landlord (WebInviteLandlord.dc.html): "Units they own". */
import { useState } from "react";
import { getUnitsWithoutLandlordApi } from "@/api/units";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { Combobox } from "@/components/ui/combobox";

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

function unitText(pickedUnit: PickedUnit): string {
  return `${pickedUnit.label} · ${pickedUnit.street}`;
}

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
  const [search, setSearch] = useState("");

  const unitsRequest = useFetcher(
    getUnitsWithoutLandlordApi,
    { search, isPickerOpen: isActive },
    ["isPickerOpen"],
  );

  const pickedUnitIds = pickedUnits.map((pickedUnit) => pickedUnit.id);
  const offeredUnits = (unitsRequest.response?.items ?? [])
    .filter((unitRow) => !pickedUnitIds.includes(unitRow.id))
    .map((unitRow): PickedUnit => ({
      id: unitRow.id,
      label: unitRow.label,
      street: unitRow.street,
    }));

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
    <Combobox<PickedUnit>
      id={id}
      isMultiple
      label={label}
      isRequired
      value={pickedUnits}
      onChange={onChange}
      options={offeredUnits}
      onSearchChange={setSearch}
      optionLabel={unitText}
      renderOption={(offeredUnit) => (
        <>
          <span className="font-medium">{offeredUnit.label}</span>
          <span className="text-content-secondary">
            {" "}
            · {offeredUnit.street}
          </span>
        </>
      )}
      emptyText={emptyText}
      placeholder="Search units…"
      placeholderWithChoices="Add another unit…"
      helperText="Only units with no landlord are listed"
      error={error}
      onBlur={onBlur}
    />
  );
};

export default UnitPicker;
