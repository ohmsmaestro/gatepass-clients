// Not designed (G-01) · Create app PIN, built from the keypad of
// 04 · Unlock (AppLock.dc.html) on the light theme (TEN-133).
import { AppText, PinPad, Screen } from "@gatepass/mobile-ui";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useOnboardingProgress } from "../../../app/onboardingProgress";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useCreatePin } from "../hooks/useCreatePin";

type EntryPhase = "first" | "confirm";

/**
 * The first screen of any signed-in account without a PIN. It cannot be
 * skipped or dismissed: there is no back button and nothing under it.
 */
export function CreatePin() {
  usePreventScreenCapture();
  const createPin = useCreatePin();
  const { continueAfterPin } = useOnboardingProgress();
  const [phase, setPhase] = useState<EntryPhase>("first");
  const [firstPin, setFirstPin] = useState("");
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [shakeSignal, setShakeSignal] = useState(0);

  function restart(restartMessage: string) {
    setPhase("first");
    setFirstPin("");
    setPin("");
    setMessage(restartMessage);
    setShakeSignal((currentSignal) => currentSignal + 1);
  }

  function handleComplete(enteredPin: string) {
    if (phase === "first") {
      setFirstPin(enteredPin);
      setPin("");
      setPhase("confirm");
      return;
    }
    if (enteredPin !== firstPin) {
      restart(copy.createPin.mismatch);
      return;
    }
    createPin.mutate(enteredPin, {
      onSuccess() {
        // The digits are not kept once the PIN is saved.
        setFirstPin("");
        setPin("");
        void continueAfterPin();
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        restart(
          error.code === "PIN_WEAK"
            ? copy.createPin.weak
            : generalErrorMessage(error),
        );
      },
    });
  }

  return (
    <Screen margin="flow" isScrollable={false}>
      <View style={styles.heading}>
        <AppText variant="flowHeading" align="center">
          {copy.createPin.title}
        </AppText>
        <AppText tone="secondary" align="center">
          {phase === "first"
            ? copy.createPin.subHeading
            : copy.createPin.confirmSubHeading}
        </AppText>
      </View>
      <View style={styles.keypad}>
        <PinPad
          value={pin}
          onChangeValue={(enteredPin) => {
            setPin(enteredPin);
            if (enteredPin.length > 0) {
              setMessage(undefined);
            }
          }}
          onComplete={handleComplete}
          error={message}
          isDisabled={createPin.isPending}
          shakeSignal={shakeSignal}
          enteredLabel={copy.appLock.pinEntered}
          deleteLabel={copy.appLock.deleteKey}
        />
        <View style={styles.progressSlot}>
          {createPin.isPending ? (
            <ActivityIndicator accessibilityLabel={copy.createPin.saving} />
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8, paddingTop: 40 },
  keypad: { flex: 1, justifyContent: "center", gap: 16 },
  progressSlot: { minHeight: 24 },
});
