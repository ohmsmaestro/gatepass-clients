/** 187 · Landlords — invite landlord (WebInviteLandlord.dc.html): "Message preview". */
import { firstNameOf } from "@gatepass/core";
import { joinWithAnd } from "@/utils/functions/people";

interface MessagePreviewProps {
  fullName: string;
  estateName: string;
  unitLabels: string[];
}

/** The link's code is made when the invite is sent, so it is masked here. */
const MASKED_LINK = "gatepass.ng/i/PLM-····";

/**
 * The WhatsApp and SMS text as the landlord will get it, built from the
 * form. It is not edited: the platform writes the sent message.
 */
const MessagePreview = ({
  fullName,
  estateName,
  unitLabels,
}: MessagePreviewProps) => {
  const firstName = fullName.trim() ? firstNameOf(fullName.trim()) : "…";
  const unitsText =
    unitLabels.length > 0 ? joinWithAnd(unitLabels) : "their unit";

  return (
    <div>
      <p className="text-sm font-semibold text-content-label">
        Message preview
      </p>
      <p className="mt-1.5 rounded-lg rounded-tl-sm bg-primary-50 px-3.5 py-3 text-base text-content">
        Hello {firstName}, {estateName} invites you to manage {unitsText} on
        Gatepass. Tap to join:{" "}
        <span className="font-semibold">{MASKED_LINK}</span> · expires in 7
        days.
      </p>
    </div>
  );
};

export default MessagePreview;
