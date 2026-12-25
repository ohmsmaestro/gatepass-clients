// Not designed for step-up · the PIN sheet of 36 · Confirm payment (PaymentAuth.dc.html), titled "Confirm it’s you" (53)
import { useApiClient } from "@gatepass/mobile-shell";
import { AppText, BottomSheet, PinPad } from "@gatepass/mobile-ui";
import { useMutation } from "@tanstack/react-query";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { copy } from "../copy/en";
import { generalErrorMessage, toAppError } from "../lib/errors";
import { type StepUpPurpose, useStepUpStore } from "../lib/stepUp";

/**
 * The app's one PIN sheet. A hook asks for it with `requestStepUpToken`;
 * the PIN is checked with `POST /auth/pin/verify` and the single-use token
 * goes back to the caller. A wrong PIN shakes the dots with the tries
 * left; a locked PIN can only be closed.
 */
export function StepUpPinSheet() {
  const apiClient = useApiClient();
  const pending = useStepUpStore((stepUp) => stepUp.pending);
  const settle = useStepUpStore((stepUp) => stepUp.settle);
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [isLocked, setLocked] = useState(false);
  const [shakeSignal, setShakeSignal] = useState(0);

  const verifyPin = useMutation({
    mutationFn: async ({
      enteredPin,
      purpose,
    }: {
      enteredPin: string;
      purpose: StepUpPurpose;
    }) => {
      const { data: stepUp } = await apiClient.POST("/auth/pin/verify", {
        body: { pin: enteredPin, purpose },
      });
      if (!stepUp) {
        throw new Error("The PIN answer was empty.");
      }
      return stepUp.stepUpToken;
    },
  });

  const sequence = pending?.sequence;
  // Every request starts with empty dots.
  useEffect(() => {
    setPin("");
    setMessage(undefined);
    setLocked(false);
  }, [sequence]);

  function check(enteredPin: string) {
    if (pending === null) {
      return;
    }
    verifyPin.mutate(
      { enteredPin, purpose: pending.purpose },
      {
        onSuccess(stepUpToken) {
          setPin("");
          settle(stepUpToken);
        },
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          setPin("");
          setShakeSignal((currentSignal) => currentSignal + 1);
          if (appError.code === "PIN_INVALID") {
            setMessage(
              copy.appLock.wrongPin(appError.numberDetail("triesLeft")),
            );
          } else if (appError.code === "PIN_LOCKED") {
            setLocked(true);
            setMessage(copy.foundation.stepUp.locked);
          } else {
            setMessage(generalErrorMessage(appError));
          }
        },
      },
    );
  }

  return (
    <BottomSheet
      isOpen={pending !== null}
      onClose={() => settle(null)}
      title={pending?.title ?? copy.foundation.stepUp.title}
      isDismissible={!verifyPin.isPending}
    >
      {pending !== null ? (
        <View style={styles.content}>
          <CaptureBlock />
          <AppText tone="secondary">
            {pending.body ?? copy.foundation.stepUp.body}
          </AppText>
          <PinPad
            value={pin}
            onChangeValue={(enteredPin) => {
              setPin(enteredPin);
              if (enteredPin.length > 0) {
                setMessage(undefined);
              }
            }}
            onComplete={check}
            error={pin.length === 0 ? message : undefined}
            isDisabled={verifyPin.isPending || isLocked}
            shakeSignal={shakeSignal}
            enteredLabel={copy.appLock.pinEntered}
            deleteLabel={copy.appLock.deleteKey}
          />
          <View style={styles.progressSlot}>
            {verifyPin.isPending ? (
              <ActivityIndicator
                accessibilityLabel={copy.foundation.stepUp.checking}
              />
            ) : null}
          </View>
        </View>
      ) : null}
    </BottomSheet>
  );
}

/** Screenshots are blocked while the keypad is up. */
function CaptureBlock() {
  usePreventScreenCapture();
  return null;
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  progressSlot: { minHeight: 24 },
});
