/** 195 · Levies & payments — levy billed (WebLevyBilled.dc.html) */
import { Dialog } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { plural } from "@gatepass/core";
import type { LevyCreateResponse } from "@/api/interfaces/levies";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { KeyValueList } from "@/components/ui/key-value-list";
import { Modal } from "@/components/ui/modal";
import { formatAmount } from "@/utils/functions/format";
import {
  formatDayKeyLong,
  reminderScheduleText,
} from "@/utils/functions/levies";

interface LevyBilledModalProps {
  isOpen: boolean;
  /** The levy just billed; kept in memory, so a reload has none. */
  billedLevy: LevyCreateResponse | null;
  onClose: () => void;
}

/**
 * `/levies?modal=billed`: how many units were billed, the total, the due
 * date and when the automatic reminders go. "View bill" opens the levy.
 */
const LevyBilledModal = ({
  isOpen,
  billedLevy,
  onClose,
}: LevyBilledModalProps) => {
  if (!billedLevy) {
    return null;
  }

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
          {plural(billedLevy.unitsBilled, "unit")} billed
        </Dialog.Title>
        <Dialog.Description className="mt-1 text-base text-content-secondary">
          {billedLevy.name} is in every resident’s Bills now, and landlords see
          it for vacant units.
        </Dialog.Description>
      </div>
      <KeyValueList
        variant="panel"
        className="mt-5"
        items={[
          { label: "Total", value: formatAmount(billedLevy.totalKobo) },
          { label: "Due", value: formatDayKeyLong(billedLevy.dueOn) },
          {
            label: "Reminders",
            value: reminderScheduleText(billedLevy.reminderDates),
          },
        ]}
      />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="outline" dimension="md" isBlock onClick={onClose}>
          Back to levies
        </Button>
        <ButtonLink
          to={`/levies/${encodeURIComponent(billedLevy.id)}`}
          variant="primary"
          dimension="md"
          className="w-full"
        >
          View bill
        </ButtonLink>
      </div>
    </Modal>
  );
};

export default LevyBilledModal;
