/** 197 · Announcements — sent (WebAnnouncementSent.dc.html) */
import { Dialog } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { plural } from "@gatepass/core";
import type { AnnouncementCreateResponse } from "@/api/interfaces/announcements";
import Button from "@/components/ui/button";
import {
  type KeyValueItem,
  KeyValueList,
} from "@/components/ui/key-value-list";
import { Modal } from "@/components/ui/modal";
import { dayKeyAtMidday } from "@/utils/functions/announcements";
import { formatDayAndMonth } from "@/utils/functions/format";

interface AnnouncementSentModalProps {
  isOpen: boolean;
  /** The platform's answer to the send; kept in memory, so a reload has none. */
  sentResult: AnnouncementCreateResponse | null;
  /** "Done": closes the modal and clears the composer. */
  onDone: () => void;
}

/**
 * `/announcements?modal=sent`: what went out, to how many people in each
 * audience, and until when it stays pinned. Guards read it on the gate
 * phones, not on their own.
 */
const AnnouncementSentModal = ({
  isOpen,
  sentResult,
  onDone,
}: AnnouncementSentModalProps) => {
  if (!sentResult) {
    return null;
  }
  const { announcement, recipientCounts } = sentResult;
  const recipientCount =
    recipientCounts.residents +
    recipientCounts.landlords +
    recipientCounts.guards;
  const pinClause = announcement.pinUntil
    ? ` and is pinned in the app until ${formatDayAndMonth(dayKeyAtMidday(announcement.pinUntil))}`
    : "";

  // Only the audiences it went to are listed.
  const summaryItems: KeyValueItem[] = [
    { label: "Residents", count: recipientCounts.residents, note: "" },
    { label: "Landlords", count: recipientCounts.landlords, note: "" },
    {
      label: "Guards",
      count: recipientCounts.guards,
      note: " · shown on the gate phones",
    },
  ]
    .filter((audience) => audience.count > 0)
    .map((audience) => ({
      label: audience.label,
      value: (
        <span className="font-figure tabular-nums">
          {audience.count}
          {audience.note}
        </span>
      ),
    }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onDone}
      dimensions="md"
      showCloseIcon={false}
    >
      <div className="flex flex-col items-center text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-pill bg-success-bg text-success-fg">
          <CheckIcon className="h-6 w-6" aria-hidden="true" />
        </span>
        <Dialog.Title className="mt-4 text-[16px] font-semibold leading-6 text-content">
          Announcement sent
        </Dialog.Title>
        <Dialog.Description className="mt-1 text-base text-content-secondary">
          “{announcement.title}” went to{" "}
          {plural(recipientCount, "person", "people")}
          {pinClause}.
        </Dialog.Description>
      </div>
      {summaryItems.length > 0 ? (
        <KeyValueList variant="panel" className="mt-5" items={summaryItems} />
      ) : null}
      <Button
        variant="primary"
        dimension="md"
        isBlock
        className="mt-5"
        onClick={onDone}
      >
        Done
      </Button>
    </Modal>
  );
};

export default AnnouncementSentModal;
