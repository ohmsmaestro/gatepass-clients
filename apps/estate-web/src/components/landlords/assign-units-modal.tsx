/** not designed: give a joined landlord more units, opened from 186 · landlord detail (WebLandlordDetail.dc.html) */
import { firstNameOf, plural } from "@gatepass/core";
import { useState } from "react";
import type { LandlordDetail } from "@/api/interfaces/landlords";
import { assignLandlordUnitsApi } from "@/api/landlords";
import { useRequest } from "@/components/hooks/use-request";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { readErrorTextList } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { joinWithAnd } from "@/utils/functions/people";
import UnitPicker, { type PickedUnit } from "./unit-picker";

interface AssignUnitsModalProps {
  isOpen: boolean;
  landlordId: string;
  landlordName: string;
  onClose: () => void;
  /** The units are the landlord's now; carries the landlord as answered. */
  onAssigned: (landlord: LandlordDetail) => void;
}

/**
 * `?modal=assign-units`: units with no landlord are given to a landlord
 * who has already joined (`POST /estate/landlords/{id}/units`). No invite
 * is sent: the units appear in the landlord's app.
 */
const AssignUnitsModal = ({
  isOpen,
  landlordId,
  landlordName,
  onClose,
  onAssigned,
}: AssignUnitsModalProps) => {
  const assignRequest = useRequest(assignLandlordUnitsApi);
  const [pickedUnits, setPickedUnits] = useState<PickedUnit[]>([]);
  const [unitsError, setUnitsError] = useState<string | undefined>();
  const firstName = firstNameOf(landlordName);

  useUnsavedChanges(isOpen && pickedUnits.length > 0);

  function closeModal() {
    setPickedUnits([]);
    setUnitsError(undefined);
    onClose();
  }

  async function assignUnits() {
    if (pickedUnits.length === 0) {
      setUnitsError("Choose at least one unit");
      return;
    }
    const [landlord, error] = await assignRequest.makeRequest({
      landlordId,
      unitIds: pickedUnits.map((pickedUnit) => pickedUnit.id),
    });
    if (error) {
      if (error.code === "UNIT_HAS_LANDLORD") {
        const ownedUnits = readErrorTextList(error, "units");
        setUnitsError(
          ownedUnits.length > 0
            ? `${joinWithAnd(ownedUnits)} already ${ownedUnits.length === 1 ? "has" : "have"} a landlord.`
            : "This unit already has a landlord.",
        );
        return;
      }
      if (error.code === "INVALID_STATE_TRANSITION") {
        setUnitsError(
          `${firstName} has not joined yet. Cancel the invite and invite them again with all their units.`,
        );
        return;
      }
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    NotifySuccess(
      pickedUnits.length === 1 && pickedUnits[0]
        ? `${pickedUnits[0].label} assigned to ${firstName}`
        : `${plural(pickedUnits.length, "unit")} assigned to ${firstName}`,
    );
    setPickedUnits([]);
    setUnitsError(undefined);
    onAssigned(landlord);
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title={`Add units for ${firstName}`}
      description={`${firstName} has already joined, so no invite is sent. The units show in their app straight away.`}
      dimensions="xl580"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeModal}>
            Cancel
          </Button>
          <Button
            variant="primary"
            dimension="md"
            isLoading={assignRequest.isLoading}
            onClick={() => void assignUnits()}
          >
            Assign units
          </Button>
        </>
      }
    >
      {/* Room for the list of units, which opens below the field. */}
      <div className="min-h-[240px]">
        <UnitPicker
          id="assign-landlord-units"
          label="Units to add"
          isActive={isOpen}
          pickedUnits={pickedUnits}
          onChange={(chosenUnits) => {
            setPickedUnits(chosenUnits);
            setUnitsError(undefined);
          }}
          onBlur={() => undefined}
          error={unitsError}
        />
      </div>
    </Modal>
  );
};

export default AssignUnitsModal;
