/** 177 · Musa Abubakar — reset guard PIN (WebResetGuardPin.dc.html) */
import { KeyIcon } from "@heroicons/react/24/outline";
import { firstNameOf } from "@gatepass/core";
import { useEffect, useState } from "react";
import { resetGuardPinApi } from "@/api/guards";
import type { Guard, GuardPinResetResponse } from "@/api/interfaces/guards";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CodePanel } from "@/components/ui/code-panel";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { track } from "@/utils/functions/track";

interface ResetPinModalProps {
  isOpen: boolean;
  guard: Guard;
  /** Signed in on a gate phone now: resetting leaves that gate unattended. */
  isOnShift: boolean;
  /** The gate the guard is at, for the warning; the usual gate otherwise. */
  gateName: string | null;
  onClose: () => void;
  /** The PIN was reset: the guard's page is read again. */
  onReset: () => void;
}

/**
 * `/guards/:guardId?modal=reset-pin`, in two phases (estate PRD OQ-30).
 * Opening the modal changes nothing: it says what will happen, with the
 * code panel empty. "Reset PIN" performs the reset; the same modal then
 * shows the one-time reset code, which is also texted to the guard, with
 * one button, "Done". Staff never see or set a PIN. The code is held in
 * memory only and is gone when the modal closes.
 */
const ResetPinModal = ({
  isOpen,
  guard,
  isOnShift,
  gateName,
  onClose,
  onReset,
}: ResetPinModalProps) => {
  const resetRequest = useRequest(resetGuardPinApi);
  const [pinReset, setPinReset] = useState<GuardPinResetResponse | null>(null);
  /** As it was when the modal opened: a reset signs the guard out. */
  const [wasOnShift, setWasOnShift] = useState(isOnShift);
  const firstName = firstNameOf(guard.name);
  const phoneLabel = gateName ? `the ${gateName} phone` : "the gate phone";

  useEffect(() => {
    if (isOpen) {
      setWasOnShift(isOnShift);
    } else {
      setPinReset(null);
    }
    // Read once per opening; a reset must not rewrite the sentence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  async function resetPin() {
    const [resetResponse, error] = await resetRequest.makeRequest(guard.id);
    if (error) {
      NotifyError(
        isAccessDeniedError(error)
          ? NO_PERMISSION_MESSAGE
          : error.status === 404
            ? "This guard no longer exists."
            : "We couldn’t reset the PIN. Try again.",
      );
      return;
    }
    track("guard_pin_reset", { role: guard.role });
    setPinReset(resetResponse);
    onReset();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reset ${firstName}’s PIN?`}
      description={
        wasOnShift
          ? `${firstName} is signed out of ${phoneLabel} now and creates a new PIN with this code.`
          : `${firstName} creates a new PIN with this code the next time they sign in on a gate phone.`
      }
      dimensions="lg"
      icon={<KeyIcon className="h-6 w-6" aria-hidden="true" />}
      iconTone="warning"
      // Once the code is showing, only "Done" closes: it is shown once.
      showCloseIcon={pinReset === null}
      isDismissible={pinReset === null}
      footer={
        pinReset ? (
          <Button variant="primary" dimension="md" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="outline" dimension="md" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              dimension="md"
              isLoading={resetRequest.isLoading}
              onClick={() => void resetPin()}
            >
              Reset PIN
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-3">
        <CodePanel
          caption={
            pinReset
              ? `Reset code · also texted to ${pinReset.phoneMasked}`
              : "Reset code"
          }
          code={pinReset?.resetCode}
          placeholder={`The reset code appears here and is texted to ${guard.phoneMasked}`}
        />
        {wasOnShift ? (
          <Callout variant="warning">
            {gateName ?? "The gate"} has no signed-in guard until {firstName}{" "}
            sets a new PIN. Passes still check if another guard signs in.
          </Callout>
        ) : null}
      </div>
    </Modal>
  );
};

export default ResetPinModal;
