// Not designed · Create your app PIN: the step between 106 · Create a
// password (LandlordPassword.dc.html) and 107 · Verify your identity
// (LandlordKyc.dc.html), built from the shared keypad (TICKETS LND-118).
import { AppText, PinPad, Screen } from "@gatepass/mobile-ui";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { useOnboardingProgress } from "../../../shared/bootstrap/onboardingProgress";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useCreatePin } from "../../auth";

type EntryPhase = "first" | "confirm";

/**
 * The first screen of any signed-in account without a PIN. It cannot be
 * skipped or dismissed: there is no back button and nothing under it. The
 * PIN later confirms payout and password changes (step-up).
 */
export function CreatePinScreen() {
  // PIN entry is never captured (SYSTEM_DESIGN section 13).
  usePreventScreenCapture("create-pin");
  const isOffline = useWritesDisabledOffline();
  const createPin = useCreatePin();
  const { continueOnboarding } = useOnboardingProgress();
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
        continueOnboarding();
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
          // The PIN is saved on the platform, so the keypad is off offline.
          isDisabled={createPin.isPending || isOffline}
          shakeSignal={shakeSignal}
          enteredLabel={copy.createPin.pinEntered}
          deleteLabel={copy.createPin.deleteKey}
        />
        <View style={styles.progressSlot}>
          {createPin.isPending ? (
            <ActivityIndicator accessibilityLabel={copy.createPin.saving} />
          ) : (
            <OfflineWriteNotice />
          )}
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
