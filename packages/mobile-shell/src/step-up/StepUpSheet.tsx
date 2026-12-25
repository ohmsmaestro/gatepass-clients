import { type Schema, AppError } from "@gatepass/api-client";
import { APP_PIN_LENGTH } from "@gatepass/core";
import {
  AppText,
  BottomSheet,
  Button,
  PasswordField,
  PinPad,
  TextLink,
} from "@gatepass/mobile-ui";
import { useMutation } from "@tanstack/react-query";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useApiClient } from "../api/ApiProvider";
import { storeLocalPinVerifier } from "../pin/pin-verifier";

/** What the PIN is asked for (`POST /auth/pin/verify` `purpose`). */
export type StepUpPurpose = Schema<"AuthStepUpPurpose">;

/** One request for the PIN sheet. */
export interface StepUpSheetRequest {
  purpose: StepUpPurpose;
  /** Sheet title; the copy's `title` when left out. */
  title?: string;
  /** Grey line under the title; the copy's `body` when left out. */
  body?: string;
  /**
   * Changes with every request, so the sheet starts with empty dots even
   * when the same purpose is asked twice in a row.
   */
  sequence?: number;
}

/** The words of the sheet; each app passes its own catalogue entries. */
export interface StepUpSheetCopy {
  title: string;
  body: string;
  /** Read while the platform checks the PIN. */
  checking: string;
  wrongPin: (triesLeft: number | undefined) => string;
  locked: string;
  /** "Choose a PIN that’s harder to guess." (password way in only). */
  weakPin?: string;
  pinEntered: string;
  deleteKey: string;
  /** Any other failure: the app's general words for an error. */
  errorMessage: (error: AppError) => string;
  /**
   * The password way in when the PIN is locked: the account password sets
   * a new PIN, which is then verified. Left out, a locked PIN can only be
   * closed.
   */
  passwordFallback?: {
    usePassword: string;
    passwordTitle: string;
    passwordBody: string;
    passwordLabel: string;
    passwordWrong: string;
    passwordContinue: string;
    newPinTitle: string;
    newPinBody: string;
    stillLocked: string;
    showPassword: string;
    hidePassword: string;
  };
}

interface StepUpSheetProps {
  /** The request being confirmed, or `null` while the sheet is closed. */
  request: StepUpSheetRequest | null;
  copy: StepUpSheetCopy;
  /** Called with the single-use token once the PIN is accepted. */
  onVerified: (stepUpToken: string) => void;
  onCancel: () => void;
}

type StepUpStage = "pin" | "password" | "newPin";

function toAppError(thrownValue: unknown): AppError {
  return thrownValue instanceof AppError
    ? thrownValue
    : new AppError({ code: "UNEXPECTED_ERROR", message: "" });
}

/** Screenshots and screen recording are blocked while a PIN is typed. */
function ScreenCaptureBlock() {
  usePreventScreenCapture("step-up");
  return null;
}

/**
 * The one PIN sheet of the tenant and landlord apps: the step-up the
 * platform asks for before a payment, a payout-account change, a password
 * change or a deletion. The PIN is checked with `POST /auth/pin/verify`
 * and the single-use `X-Step-Up-Token` goes back to the caller; it is
 * never stored. A wrong PIN shakes the dots with the tries left. A locked
 * PIN can only be closed, unless the copy carries `passwordFallback`.
 * The digits and the password are held only while they are typed.
 */
export function StepUpSheet({
  request,
  copy,
  onVerified,
  onCancel,
}: StepUpSheetProps) {
  const apiClient = useApiClient();
  const [stage, setStage] = useState<StepUpStage>("pin");
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AppError | null>(null);
  const [shakeSignal, setShakeSignal] = useState(0);
  const isOpen = request !== null;
  const purpose = request?.purpose ?? null;
  const sequence = request?.sequence;
  const passwordCopy = copy.passwordFallback;

  const verifyPin = useMutation({
    retry: false,
    mutationFn: async (input: { pin: string; purpose: StepUpPurpose }) => {
      const { data: stepUp } = await apiClient.POST("/auth/pin/verify", {
        body: input,
      });
      if (!stepUp) {
        throw new Error("The PIN answer was empty.");
      }
      return stepUp.stepUpToken;
    },
  });

  const stepUpWithPassword = useMutation({
    retry: false,
    mutationFn: async (input: {
      password: string;
      newPin: string;
      purpose: StepUpPurpose;
    }) => {
      await apiClient.PUT("/auth/pin", {
        body: { pin: input.newPin, password: input.password },
      });
      // The lock screen checks the new PIN offline from now on.
      await storeLocalPinVerifier(input.newPin).catch(() => undefined);
      const { data: stepUp } = await apiClient.POST("/auth/pin/verify", {
        body: { pin: input.newPin, purpose: input.purpose },
      });
      if (!stepUp) {
        throw new Error("The PIN answer was empty.");
      }
      return stepUp.stepUpToken;
    },
  });

  const isChecking = verifyPin.isPending || stepUpWithPassword.isPending;
  const isPinLocked = stage === "pin" && error?.code === "PIN_LOCKED";

  // Every request, and every close, starts with empty dots.
  useEffect(() => {
    setStage("pin");
    setPin("");
    setPassword("");
    setError(null);
  }, [isOpen, sequence]);

  function pinErrorMessage(): string | undefined {
    if (error === null) {
      return undefined;
    }
    if (error.code === "PIN_INVALID") {
      return copy.wrongPin(error.numberDetail("triesLeft"));
    }
    if (error.code === "PIN_LOCKED") {
      return copy.locked;
    }
    if (error.code === "PIN_WEAK" && copy.weakPin) {
      return copy.weakPin;
    }
    return copy.errorMessage(error);
  }

  function refuse(thrownValue: unknown) {
    setPin("");
    setError(toAppError(thrownValue));
    setShakeSignal((currentSignal) => currentSignal + 1);
  }

  function checkPin(enteredPin: string) {
    if (purpose === null) {
      return;
    }
    setError(null);
    verifyPin.mutate(
      { pin: enteredPin, purpose },
      {
        onSuccess(stepUpToken) {
          setPin("");
          onVerified(stepUpToken);
        },
        onError: refuse,
      },
    );
  }

  function setNewPin(newPin: string) {
    if (purpose === null) {
      return;
    }
    setError(null);
    stepUpWithPassword.mutate(
      { password, newPin, purpose },
      {
        onSuccess: onVerified,
        onError(thrownValue) {
          const refusal = toAppError(thrownValue);
          refuse(refusal);
          if (refusal.code === "AUTH_INVALID_CREDENTIALS") {
            setPassword("");
            setStage("password");
          }
        },
      },
    );
  }

  function renderStage() {
    if (stage === "password" && passwordCopy) {
      return (
        <>
          <AppText tone="secondary">{passwordCopy.passwordBody}</AppText>
          <PasswordField
            label={passwordCopy.passwordLabel}
            value={password}
            onChangeText={(enteredPassword) => {
              setPassword(enteredPassword);
              setError(null);
            }}
            purpose="current"
            error={
              error?.code === "AUTH_INVALID_CREDENTIALS"
                ? passwordCopy.passwordWrong
                : undefined
            }
            showPasswordLabel={passwordCopy.showPassword}
            hidePasswordLabel={passwordCopy.hidePassword}
          />
          <Button
            label={passwordCopy.passwordContinue}
            disabled={password.length === 0}
            onPress={() => {
              setError(null);
              setPin("");
              setStage("newPin");
            }}
          />
        </>
      );
    }
    if (stage === "newPin" && passwordCopy) {
      return (
        <>
          <AppText tone="secondary">{passwordCopy.newPinBody}</AppText>
          <PinPad
            value={pin}
            onChangeValue={setPin}
            onComplete={setNewPin}
            length={APP_PIN_LENGTH}
            error={
              pin.length === 0
                ? error?.code === "PIN_LOCKED"
                  ? passwordCopy.stillLocked
                  : pinErrorMessage()
                : undefined
            }
            isDisabled={isChecking}
            shakeSignal={shakeSignal}
            enteredLabel={copy.pinEntered}
            deleteLabel={copy.deleteKey}
          />
        </>
      );
    }
    return (
      <>
        <AppText tone="secondary">{request?.body ?? copy.body}</AppText>
        <PinPad
          value={pin}
          onChangeValue={(enteredPin) => {
            setPin(enteredPin);
            if (enteredPin.length > 0 && !isPinLocked) {
              setError(null);
            }
          }}
          onComplete={checkPin}
          length={APP_PIN_LENGTH}
          error={pin.length === 0 ? pinErrorMessage() : undefined}
          isDisabled={isChecking || isPinLocked}
          shakeSignal={shakeSignal}
          enteredLabel={copy.pinEntered}
          deleteLabel={copy.deleteKey}
        />
        {isPinLocked && passwordCopy ? (
          <TextLink
            label={passwordCopy.usePassword}
            onPress={() => {
              setError(null);
              setStage("password");
            }}
          />
        ) : null}
      </>
    );
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onCancel}
      title={
        stage === "password" && passwordCopy
          ? passwordCopy.passwordTitle
          : stage === "newPin" && passwordCopy
            ? passwordCopy.newPinTitle
            : (request?.title ?? copy.title)
      }
      isDismissible={!isChecking}
    >
      {isOpen ? (
        <View style={styles.content}>
          <ScreenCaptureBlock />
          {renderStage()}
          <View style={styles.progressSlot}>
            {isChecking ? (
              <ActivityIndicator accessibilityLabel={copy.checking} />
            ) : null}
          </View>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  progressSlot: { minHeight: 24 },
});
