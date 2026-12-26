/** not designed (estate PRD 6.10): "Resume access", opened from 190 · Adaeze Obi — resident detail (WebResidentDetail.dc.html) */
import { firstNameOf } from "@gatepass/core";
import type { ApiError } from "@/api/client/request";
import type { ResidentTenant } from "@/api/interfaces/residents";
import { resumeGateAccessApi } from "@/api/residents";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { unitLabelAsDrawn } from "@/utils/functions/residents";
import { track } from "@/utils/functions/track";

function resumeErrorMessage(error: ApiError): string {
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  // The platform does not lift a pause yet.
  if (error.status === 405 || error.status === 501) {
    return "Resuming gate access isn’t available yet.";
  }
  return error.message;
}

interface ResumeAccessDialogProps {
  isOpen: boolean;
  tenant: ResidentTenant;
  /** The pause in force; `null` once it is lifted or while the dialog closes. */
  suspensionId: string | null;
  onClose: () => void;
  /** The pause is lifted, or was already gone: the page is read again. */
  onResumed: () => void;
}

/**
 * `?modal=resume`: confirms before the household's passes that are still
 * in date work again.
 */
const ResumeAccessDialog = ({
  isOpen,
  tenant,
  suspensionId,
  onClose,
  onResumed,
}: ResumeAccessDialogProps) => {
  const resumeRequest = useRequest(resumeGateAccessApi);
  const tenantFirstName = firstNameOf(tenant.name);
  const unitLabel = unitLabelAsDrawn(tenant.unitLabel);

  async function resumeAccess() {
    if (!suspensionId) {
      return;
    }
    const [, error] = await resumeRequest.makeRequest(suspensionId);
    if (error) {
      // Already lifted, or its date has passed: the page shows it as it is.
      if (error.status === 404 || error.code === "INVALID_STATE_TRANSITION") {
        NotifyError("This pause was already lifted.");
        onResumed();
        return;
      }
      NotifyError(resumeErrorMessage(error));
      return;
    }
    track("access_resumed");
    NotifySuccess(`Gate access resumed for ${unitLabel}`);
    onResumed();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Resume gate access for ${unitLabel}?`}
      description={`${tenantFirstName}’s passes that are still in date work again. ${tenantFirstName} and the landlord are told.`}
      dimensions="md"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            dimension="md"
            isLoading={resumeRequest.isLoading}
            onClick={resumeAccess}
          >
            Resume access
          </Button>
        </>
      }
    />
  );
};

export default ResumeAccessDialog;
