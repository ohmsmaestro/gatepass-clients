import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Schema } from "@gatepass/api-client";
import {
  type StepUpSheetCopy,
  StepUpSheet,
} from "@gatepass/mobile-shell/native";
import { generalErrorMessage } from "../api/errors";
import { copy } from "../copy/en";

/** What a step-up token is for; the platform accepts it for that one call. */
export type StepUpPurpose = Extract<
  Schema<"AuthStepUpPurpose">,
  "PAYOUT_ACCOUNT" | "PASSWORD_CHANGE" | "ACCOUNT_DELETION"
>;

/**
 * The landlord app's words for the shared PIN sheet, with the password
 * way in for a locked PIN (TICKETS LND-118).
 */
const STEP_UP_SHEET_COPY: StepUpSheetCopy = {
  title: copy.pinSheet.title,
  body: copy.pinSheet.body,
  checking: copy.pinSheet.checking,
  wrongPin: copy.pinSheet.wrongPin,
  locked: copy.pinSheet.locked,
  weakPin: copy.createPin.weak,
  pinEntered: copy.createPin.pinEntered,
  deleteKey: copy.createPin.deleteKey,
  errorMessage: generalErrorMessage,
  passwordFallback: {
    usePassword: copy.pinSheet.usePassword,
    passwordTitle: copy.pinSheet.passwordTitle,
    passwordBody: copy.pinSheet.passwordBody,
    passwordLabel: copy.pinSheet.passwordLabel,
    passwordWrong: copy.pinSheet.passwordWrong,
    passwordContinue: copy.pinSheet.passwordContinue,
    newPinTitle: copy.pinSheet.newPinTitle,
    newPinBody: copy.pinSheet.newPinBody,
    stillLocked: copy.pinSheet.stillLocked,
    showPassword: copy.common.showPassword,
    hidePassword: copy.common.hidePassword,
  },
};

/**
 * Shows the PIN sheet and resolves with a single-use step-up token for
 * exactly one mutation, or `null` when the user closed the sheet.
 */
export type RequireStepUp = (purpose: StepUpPurpose) => Promise<string | null>;

const StepUpContext = createContext<RequireStepUp | null>(null);

interface StepUpProviderProps {
  children: ReactNode;
}

/**
 * Owns the one step-up sheet of the app (ADR-09): no screen handles PINs
 * itself, and a token never reaches the query cache. The sheet is the one
 * shared with the tenant app (`@gatepass/mobile-shell`).
 */
export function StepUpProvider({ children }: StepUpProviderProps) {
  const [purpose, setPurpose] = useState<StepUpPurpose | null>(null);
  const settle = useRef<((stepUpToken: string | null) => void) | null>(null);

  const finish = useCallback((stepUpToken: string | null) => {
    settle.current?.(stepUpToken);
    settle.current = null;
    setPurpose(null);
  }, []);

  const requireStepUp = useCallback<RequireStepUp>((requestedPurpose) => {
    // A second request while the sheet is up replaces the first.
    settle.current?.(null);
    return new Promise<string | null>((resolve) => {
      settle.current = resolve;
      setPurpose(requestedPurpose);
    });
  }, []);

  const contextValue = useMemo(() => requireStepUp, [requireStepUp]);

  return (
    <StepUpContext.Provider value={contextValue}>
      {children}
      <StepUpSheet
        request={
          purpose === null
            ? null
            : { purpose, body: copy.pinSheet.bodyByPurpose[purpose] }
        }
        copy={STEP_UP_SHEET_COPY}
        onVerified={finish}
        onCancel={() => finish(null)}
      />
    </StepUpContext.Provider>
  );
}

/** `requireStepUp(purpose)`: "Confirm with app PIN" before a sensitive change. */
export function useRequireStepUp(): RequireStepUp {
  const requireStepUp = useContext(StepUpContext);
  if (requireStepUp === null) {
    throw new Error("useRequireStepUp must be used inside <StepUpProvider>.");
  }
  return requireStepUp;
}
