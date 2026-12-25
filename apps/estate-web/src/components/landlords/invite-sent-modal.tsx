/** 188 · Landlords — invite sent (WebInviteSent.dc.html) */
import { Dialog } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { DocumentDuplicateIcon } from "@heroicons/react/24/outline";
import { firstNameOf } from "@gatepass/core";
import Button from "@/components/ui/button";
import { KeyValueList } from "@/components/ui/key-value-list";
import { Modal } from "@/components/ui/modal";
import { formatDate, formatPhone } from "@/utils/functions/format";
import type { SentLandlordInvite } from "./invite-landlord-modal";
import { copyInviteLink } from "./use-invite-actions";

interface InviteSentModalProps {
  isOpen: boolean;
  /** The invite just sent; kept in memory, so a reload has none. */
  sentInvite: SentLandlordInvite | null;
  onClose: () => void;
}

/**
 * `/landlords?modal=invite-sent`: where the invite went, when its link
 * expires and what the landlord does next. The link can be copied to
 * share by hand.
 */
const InviteSentModal = ({
  isOpen,
  sentInvite,
  onClose,
}: InviteSentModalProps) => {
  if (!sentInvite) {
    return null;
  }
  const firstName = firstNameOf(sentInvite.fullName);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      dimensions="md"
      showCloseIcon={false}
    >
      <div className="flex flex-col items-center text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-pill bg-success-bg text-success-fg">
          <CheckIcon className="h-6 w-6" aria-hidden="true" />
        </span>
        <Dialog.Title className="mt-4 text-[16px] font-semibold leading-6 text-content">
          Invite sent to {sentInvite.fullName}
        </Dialog.Title>
        <Dialog.Description className="mt-1 text-base text-content-secondary">
          By WhatsApp and SMS to {formatPhone(sentInvite.phone)}. We remind{" "}
          {firstName} after 3 days if they haven’t joined.
        </Dialog.Description>
      </div>
      <KeyValueList
        variant="panel"
        className="mt-5"
        items={[
          {
            label: sentInvite.units.length === 1 ? "Unit" : "Units",
            value: (
              <>
                {sentInvite.units.map((sentUnit) => (
                  <span key={sentUnit.id} className="block">
                    {sentUnit.label} · {sentUnit.street}
                  </span>
                ))}
              </>
            ),
          },
          {
            label: "Link expires",
            value: formatDate(sentInvite.invite.expiresAt),
          },
          {
            label: "Next",
            value: `${firstName} verifies identity, then invites tenants`,
          },
        ]}
      />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          dimension="md"
          isBlock
          onClick={() => void copyInviteLink(sentInvite.invite.url)}
          leftSlot={() => (
            <DocumentDuplicateIcon className="h-4 w-4" aria-hidden="true" />
          )}
        >
          Copy link
        </Button>
        <Button variant="primary" dimension="md" isBlock onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
};

export default InviteSentModal;
