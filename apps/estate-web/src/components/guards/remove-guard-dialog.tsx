/** not designed: "Remove" on 173 · Musa Abubakar — guard detail (WebGuardDetail.dc.html) (estate PRD 6.6). */
import { firstNameOf } from "@gatepass/core";
import { useEffect, useState } from "react";
import { removeGuardApi } from "@/api/guards";
import type { Guard } from "@/api/interfaces/guards";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Checkbox from "@/components/ui/checkbox";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { track } from "@/utils/functions/track";

interface RemoveGuardDialogProps {
  isOpen: boolean;
  guard: Guard;
  /** Signed in on a gate phone now: "Remove anyway" must be ticked. */
  isOnShift: boolean;
  /** The gate the guard is at, for the on-shift line. */
  gateName: string | null;
  onClose: () => void;
  /** The guard is removed, or was already gone. */
  onRemoved: () => void;
}

/**
 * `/guards/:guardId?modal=remove`: confirms before a guard loses access
 * to every gate phone. Past entries keep the guard's name. A guard who is
 * on shift can only be removed with "Remove anyway" ticked; the platform
 * says so (`GUARD_ON_SHIFT`) when the page did not know.
 */
const RemoveGuardDialog = ({
  isOpen,
  guard,
  isOnShift,
  gateName,
  onClose,
  onRemoved,
}: RemoveGuardDialogProps) => {
  const removeRequest = useRequest(removeGuardApi);
  /** The platform refused because the guard is on shift. */
  const [wasRefusedOnShift, setWasRefusedOnShift] = useState(false);
  const [isRemovingAnyway, setIsRemovingAnyway] = useState(false);
  const firstName = firstNameOf(guard.name);
  const needsConfirmation = isOnShift || wasRefusedOnShift;

  useEffect(() => {
    if (!isOpen) {
      setWasRefusedOnShift(false);
      setIsRemovingAnyway(false);
    }
  }, [isOpen]);

  async function removeGuard() {
    const [, error] = await removeRequest.makeRequest({
      guardId: guard.id,
      isForced: needsConfirmation && isRemovingAnyway,
    });
    if (error) {
      if (error.code === "GUARD_ON_SHIFT") {
        setWasRefusedOnShift(true);
        setIsRemovingAnyway(false);
        return;
      }
      if (error.status === 404) {
        NotifyError("This guard was already removed.");
        onRemoved();
        return;
      }
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    track("guard_removed", { role: guard.role });
    NotifySuccess(`${guard.name} removed`);
    onRemoved();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Remove ${guard.name}?`}
      description={`${firstName} can no longer sign in on any gate phone. Past entries keep their name.`}
      dimensions="md"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            dimension="md"
            isLoading={removeRequest.isLoading}
            disabled={needsConfirmation && !isRemovingAnyway}
            onClick={() => void removeGuard()}
          >
            Remove guard
          </Button>
        </>
      }
    >
      {needsConfirmation ? (
        <div className="flex flex-col gap-3" role="alert">
          <p className="text-base font-medium text-content">
            {firstName} is on shift{gateName ? ` at ${gateName}` : ""} now.
          </p>
          <Checkbox
            id="remove-guard-anyway"
            label="Remove anyway"
            checked={isRemovingAnyway}
            onChange={(changeEvent) =>
              setIsRemovingAnyway(changeEvent.target.checked)
            }
          />
        </div>
      ) : undefined}
    </Modal>
  );
};

export default RemoveGuardDialog;
