import type { AppError } from "@gatepass/api-client";
import { APP_PIN_LENGTH } from "@gatepass/core";
import {
  AppText,
  BottomSheet,
  Button,
  PasswordField,
  PinPad,
  TextLink,
} from "@gatepass/mobile-ui";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { generalErrorMessage, toAppError } from "../api/errors";
import { copy } from "../copy/en";
import {
  type StepUpPurpose,
  useStepUpWithPassword,
  useVerifyStepUpPin,
} from "./useStepUpVerification";

interface StepUpSheetProps {
  /** The purpose being confirmed, or `null` while the sheet is closed. */
  purpose: StepUpPurpose | null;
  /** Called with the single-use token once the PIN is accepted. */
  onVerified: (stepUpToken: string) => void;
  onCancel: () => void;
}

type StepUpStage = "pin" | "password" | "newPin";

function pinErrorMessage(error: AppError | null): string | undefined {
  if (error === null) {
    return undefined;
  }
  if (error.code === "PIN_INVALID") {
    return copy.pinSheet.wrongPin(error.numberDetail("triesLeft"));
  }
  if (error.code === "PIN_LOCKED") {
    return copy.pinSheet.locked;
  }
  if (error.code === "PIN_WEAK") {
    return copy.createPin.weak;
  }
  return generalErrorMessage(error);
}

/** Screenshots and screen recording are blocked while a PIN is typed. */
function ScreenCaptureBlock() {
  usePreventScreenCapture("step-up");
  return null;
}

/**
 * "Confirm with app PIN": the step-up the platform asks for before a
 * payout account or a password is changed (ADR-09). Not designed (TICKETS
 * LND-118). A locked PIN falls back to the account password, which sets a
 * new PIN. The digits and the password are held only while they are typed.
 */
export function StepUpSheet({
  purpose,
  onVerified,
  onCancel,
}: StepUpSheetProps) {
  const verifyPin = useVerifyStepUpPin();
  const stepUpWithPassword = useStepUpWithPassword();
  const [stage, setStage] = useState<StepUpStage>("pin");
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<AppError | null>(null);
  const [shakeSignal, setShakeSignal] = useState(0);
  const isOpen = purpose !== null;
  const isChecking = verifyPin.isPending || stepUpWithPassword.isPending;
  const isPinLocked = stage === "pin" && error?.code === "PIN_LOCKED";

  useEffect(() => {
    if (!isOpen) {
      setStage("pin");
      setPin("");
      setPassword("");
      setError(null);
    }
  }, [isOpen]);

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
      { onSuccess: onVerified, onError: refuse },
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
    if (stage === "password") {
      return (
        <>
          <AppText tone="secondary">{copy.pinSheet.passwordBody}</AppText>
          <PasswordField
            label={copy.pinSheet.passwordLabel}
            value={password}
            onChangeText={(enteredPassword) => {
              setPassword(enteredPassword);
              setError(null);
            }}
            purpose="current"
            error={
              error?.code === "AUTH_INVALID_CREDENTIALS"
                ? copy.pinSheet.passwordWrong
                : undefined
            }
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
          />
          <Button
            label={copy.pinSheet.passwordContinue}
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
    if (stage === "newPin") {
      return (
        <>
          <AppText tone="secondary">{copy.pinSheet.newPinBody}</AppText>
          <PinPad
            value={pin}
            onChangeValue={setPin}
            onComplete={setNewPin}
            length={APP_PIN_LENGTH}
            error={
              pin.length === 0
                ? error?.code === "PIN_LOCKED"
                  ? copy.pinSheet.stillLocked
                  : pinErrorMessage(error)
                : undefined
            }
            isDisabled={isChecking}
            shakeSignal={shakeSignal}
            enteredLabel={copy.createPin.pinEntered}
            deleteLabel={copy.createPin.deleteKey}
          />
        </>
      );
    }
    return (
      <>
        <AppText tone="secondary">
          {purpose ? copy.pinSheet.bodyByPurpose[purpose] : copy.pinSheet.body}
        </AppText>
        <PinPad
          value={pin}
          onChangeValue={setPin}
          onComplete={checkPin}
          length={APP_PIN_LENGTH}
          error={pin.length === 0 ? pinErrorMessage(error) : undefined}
          isDisabled={isChecking || isPinLocked}
          shakeSignal={shakeSignal}
          enteredLabel={copy.createPin.pinEntered}
          deleteLabel={copy.createPin.deleteKey}
        />
        {isPinLocked ? (
          <TextLink
            label={copy.pinSheet.usePassword}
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
        stage === "pin"
          ? copy.pinSheet.title
          : stage === "password"
            ? copy.pinSheet.passwordTitle
            : copy.pinSheet.newPinTitle
      }
      isDismissible={!isChecking}
    >
      <View style={styles.content}>
        {isOpen ? <ScreenCaptureBlock /> : null}
        {renderStage()}
        <View style={styles.progressSlot}>
          {isChecking ? (
            <ActivityIndicator accessibilityLabel={copy.pinSheet.checking} />
          ) : null}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  progressSlot: { minHeight: 24 },
});
