/** not designed: "Remove estate rules", opened from 199 · Settings — Estate & gates (WebSettings.dc.html) */
import { deleteRulesDocumentApi } from "@/api/settings";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";

interface RemoveEstateRulesDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** The document is gone (or already was): the page shows none. */
  onRemoved: () => void;
}

/**
 * `?modal=remove-rules`: confirms before the estate rules document is
 * taken down. Landlords can no longer share it; tenancies that already
 * carry a copy keep it.
 */
const RemoveEstateRulesDialog = ({
  isOpen,
  onClose,
  onRemoved,
}: RemoveEstateRulesDialogProps) => {
  const removeRequest = useRequest(deleteRulesDocumentApi);

  async function removeRules() {
    const [, error] = await removeRequest.makeRequest(undefined);
    if (error) {
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    // Proposed copy
    NotifySuccess("Estate rules removed");
    onRemoved();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      // Proposed copy
      title="Remove the estate rules?"
      // Proposed copy
      description="Landlords will no longer be able to share the rules with new tenants. You can upload them again at any time."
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
            onClick={removeRules}
          >
            {/* Proposed copy */}
            Remove rules
          </Button>
        </>
      }
    />
  );
};

export default RemoveEstateRulesDialog;
