/** not designed: cancel a landlord invite, opened from 185 · Landlords (WebLandlords.dc.html) */
import { firstNameOf } from "@gatepass/core";
import { cancelLandlordInviteApi } from "@/api/landlords";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { track } from "@/utils/functions/track";

interface CancelInviteDialogProps {
  isOpen: boolean;
  inviteId: string | null;
  landlordName: string;
  onClose: () => void;
  /** The invite is cancelled, or was already closed: the list is read again. */
  onCancelled: () => void;
}

/**
 * `?modal=cancel-invite&inviteId=…`: confirms before the link stops
 * working. Cancelling frees the invited units for another landlord.
 */
const CancelInviteDialog = ({
  isOpen,
  inviteId,
  landlordName,
  onClose,
  onCancelled,
}: CancelInviteDialogProps) => {
  const cancelRequest = useRequest(cancelLandlordInviteApi);
  const firstName = firstNameOf(landlordName);

  async function cancelInvite() {
    if (!inviteId) {
      return;
    }
    const [, error] = await cancelRequest.makeRequest(inviteId);
    if (error) {
      if (error.code === "INVALID_STATE_TRANSITION") {
        NotifyError("This invite was already accepted or cancelled.");
        onCancelled();
        return;
      }
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    track("landlord_invite_cancelled");
    NotifySuccess("Invite cancelled");
    onCancelled();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cancel ${firstName}’s invite?`}
      description={`${firstName} can no longer join with this link. The units are free to invite another landlord.`}
      dimensions="md"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            Keep invite
          </Button>
          <Button
            variant="danger"
            dimension="md"
            isLoading={cancelRequest.isLoading}
            onClick={cancelInvite}
          >
            Cancel invite
          </Button>
        </>
      }
    />
  );
};

export default CancelInviteDialog;
