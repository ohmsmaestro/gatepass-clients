// Not designed · the warning before a payout account change on a rooted or jailbroken phone (TICKETS LND-245)
import {
  DeviceIntegrityWarningSheet,
  useDeviceIntegrity,
} from "@gatepass/mobile-shell/native";
import { type ReactNode, useRef, useState } from "react";
import { copy } from "../../../shared/copy/en";

interface PayoutIntegrityWarning {
  /**
   * Runs the action at once on a phone that reads as intact (or when the
   * check could not tell); on a rooted or jailbroken phone asks first.
   */
  warnThen: (startPayoutChange: () => void) => void;
  /** Draw this once in the screen: the sheet, closed until it is needed. */
  warningSheet: ReactNode;
}

/**
 * The advisory of SYSTEM_DESIGN section 14 ("Device integrity"): a
 * warning, never a block. "Continue anyway" goes on to the payout form;
 * "Cancel", a tap outside or a drag down leaves things as they were. The
 * change itself still needs the PIN step-up and the platform's 24-hour
 * hold.
 */
export function usePayoutIntegrityWarning(): PayoutIntegrityWarning {
  const isDeviceCompromised = useDeviceIntegrity() === "compromised";
  const [isOpen, setIsOpen] = useState(false);
  const pendingChange = useRef<(() => void) | null>(null);

  function warnThen(startPayoutChange: () => void) {
    if (!isDeviceCompromised) {
      startPayoutChange();
      return;
    }
    pendingChange.current = startPayoutChange;
    setIsOpen(true);
  }

  function close(shouldContinue: boolean) {
    const startPayoutChange = pendingChange.current;
    pendingChange.current = null;
    setIsOpen(false);
    if (shouldContinue) {
      startPayoutChange?.();
    }
  }

  return {
    warnThen,
    warningSheet: (
      <DeviceIntegrityWarningSheet
        isOpen={isOpen}
        title={copy.deviceIntegrity.title}
        paragraphs={[
          copy.deviceIntegrity.body,
          copy.deviceIntegrity.payoutAdvice,
        ]}
        acknowledgeLabel={copy.deviceIntegrity.continueAnyway}
        onAcknowledge={() => close(true)}
        cancelLabel={copy.deviceIntegrity.cancel}
        onCancel={() => close(false)}
      />
    ),
  };
}
