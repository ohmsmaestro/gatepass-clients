/** not designed: "Phone lost or stolen", opened from 172 · Guards & gates (WebGuards.dc.html) (estate PRD 6.6). */
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { revokeGateDeviceApi } from "@/api/guards";
import type { Gate } from "@/api/interfaces/settings";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { track } from "@/utils/functions/track";

interface RevokePhoneDialogProps {
  isOpen: boolean;
  /** The gate whose phone is being revoked; `null` when it is not found. */
  gate: Gate | null;
  onClose: () => void;
  /** The phone is revoked, or was already gone: the gates are read again. */
  onRevoked: () => void;
}

/**
 * `/guards?modal=revoke-phone&deviceId=…`: confirms before a lost or
 * stolen gate phone is cut off. The phone stops working at once; the gate
 * has no phone until another is enrolled.
 */
const RevokePhoneDialog = ({
  isOpen,
  gate,
  onClose,
  onRevoked,
}: RevokePhoneDialogProps) => {
  const revokeRequest = useRequest(revokeGateDeviceApi);
  const device = gate?.device;

  async function revokePhone() {
    if (!device || !gate) {
      return;
    }
    const [, error] = await revokeRequest.makeRequest(device.id);
    if (error) {
      if (error.status === 404) {
        NotifyError("This phone was already revoked.");
        onRevoked();
        return;
      }
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    track("phone_revoked");
    NotifySuccess(`${gate.name} phone revoked`);
    onRevoked();
  }

  return (
    <Modal
      isOpen={isOpen && Boolean(device)}
      onClose={onClose}
      title={`Revoke the ${gate?.name ?? "gate"} phone?`}
      description="This phone stops working at once. Enrol another phone to reopen the gate."
      dimensions="md"
      icon={<ExclamationTriangleIcon className="h-6 w-6" aria-hidden="true" />}
      iconTone="danger"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            dimension="md"
            isLoading={revokeRequest.isLoading}
            onClick={() => void revokePhone()}
          >
            Revoke phone
          </Button>
        </>
      }
    />
  );
};

export default RevokePhoneDialog;
