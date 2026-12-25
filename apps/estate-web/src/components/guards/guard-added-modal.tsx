/** 175 · Guards & gates — guard added (WebGuardAdded.dc.html) */
import { Dialog } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import { firstNameOf, plural } from "@gatepass/core";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Callout } from "@/components/ui/callout";
import { CodePanel } from "@/components/ui/code-panel";
import { Modal } from "@/components/ui/modal";
import LiveCountsContext from "@/context/live-counts-context";
import { formatPhone } from "@/utils/functions/format";

/** A setup code just issued; kept in memory only, so a reload has none. */
export interface IssuedSetupCode {
  guardName: string;
  phone: string;
  /** The guard's usual gate; `null` for "All gates". */
  usualGate: string | null;
  setupCode: string;
  expiresAt: string;
  /** A fresh code for a guard added earlier, not a new guard. */
  isReissue: boolean;
}

interface GuardAddedModalProps {
  isOpen: boolean;
  issuedCode: IssuedSetupCode | null;
  onClose: () => void;
}

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** "the walk gate phone", "the Gate 1 phone" or "any gate phone". */
function gatePhonePhrase(usualGate: string | null): string {
  if (!usualGate) {
    return "any gate phone";
  }
  const gateName = /^gate\b/i.test(usualGate)
    ? usualGate
    : usualGate.charAt(0).toLowerCase() + usualGate.slice(1);
  return `the ${gateName} phone`;
}

/**
 * `/guards?modal=guard-added`: the guard exists and the platform has
 * texted them a one-time setup code, shown here once so the manager can
 * read it out. The code lives in memory only: it is never put in the
 * address bar or in storage, and a reload drops the modal. When the
 * roster has uncovered shifts the amber note points at the next step.
 */
const GuardAddedModal = ({
  isOpen,
  issuedCode,
  onClose,
}: GuardAddedModalProps) => {
  const { uncoveredShifts } = LiveCountsContext.useContainer();

  if (!issuedCode) {
    return null;
  }
  const firstName = firstNameOf(issuedCode.guardName);
  const hoursLeft = Math.max(
    1,
    Math.round(
      (new Date(issuedCode.expiresAt).getTime() - Date.now()) /
        MILLISECONDS_PER_HOUR,
    ),
  );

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
          {issuedCode.isReissue
            ? `New setup code for ${issuedCode.guardName}`
            : `${issuedCode.guardName} is added`}
        </Dialog.Title>
        <Dialog.Description className="mt-1 text-base text-content-secondary">
          We texted the setup code to {formatPhone(issuedCode.phone)}.{" "}
          {firstName} creates a PIN on {gatePhonePhrase(issuedCode.usualGate)}.
        </Dialog.Description>
      </div>
      <CodePanel
        className="mt-5"
        caption={`One-time setup code · expires in ${plural(hoursLeft, "hour")}`}
        code={issuedCode.setupCode}
      />
      {uncoveredShifts > 0 ? (
        <Callout variant="warning" icon={CalendarDaysIcon} className="mt-3">
          Next: give {firstName} a shift.{" "}
          {uncoveredShifts === 1
            ? "1 shift this week has no guard."
            : `${uncoveredShifts} shifts this week have no guard.`}
        </Callout>
      ) : null}
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Button variant="outline" dimension="md" isBlock onClick={onClose}>
          Done
        </Button>
        <ButtonLink
          to="/roster"
          variant="primary"
          dimension="md"
          className="w-full"
        >
          Assign a shift
        </ButtonLink>
      </div>
    </Modal>
  );
};

export default GuardAddedModal;
