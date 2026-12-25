// Not designed for step-up · the PIN sheet of 36 · Confirm payment (PaymentAuth.dc.html), titled "Confirm it’s you" (53)
import {
  type StepUpSheetCopy,
  StepUpSheet,
} from "@gatepass/mobile-shell/native";
import { copy } from "../copy/en";
import { generalErrorMessage } from "../lib/errors";
import { useStepUpStore } from "../lib/stepUp";

/** The tenant app's words for the shared PIN sheet. A locked PIN can only be closed. */
const STEP_UP_SHEET_COPY: StepUpSheetCopy = {
  title: copy.foundation.stepUp.title,
  body: copy.foundation.stepUp.body,
  checking: copy.foundation.stepUp.checking,
  wrongPin: copy.appLock.wrongPin,
  locked: copy.foundation.stepUp.locked,
  pinEntered: copy.appLock.pinEntered,
  deleteKey: copy.appLock.deleteKey,
  errorMessage: generalErrorMessage,
};

/**
 * The app's one PIN sheet, shared with the landlord app
 * (`@gatepass/mobile-shell`). A hook asks for it with
 * `requestStepUpToken`; the PIN is checked with `POST /auth/pin/verify`
 * and the single-use token goes back to the caller. A wrong PIN shakes
 * the dots with the tries left; a locked PIN can only be closed.
 */
export function StepUpPinSheet() {
  const pending = useStepUpStore((stepUp) => stepUp.pending);
  const settle = useStepUpStore((stepUp) => stepUp.settle);
  return (
    <StepUpSheet
      request={pending}
      copy={STEP_UP_SHEET_COPY}
      onVerified={settle}
      onCancel={() => settle(null)}
    />
  );
}
