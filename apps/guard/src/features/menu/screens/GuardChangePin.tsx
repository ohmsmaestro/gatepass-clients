// 97 · Change PIN (GuardChangePin.dc.html)
import { AppText, Banner, Button, Screen, useToast } from "@gatepass/mobile-ui";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import {
  changeShiftPin,
  verifyCurrentPin,
} from "../../../services/session/changePin";
import { useDeviceStore } from "../../../state/deviceStore";
import { PinEntry } from "../../../ui/PinEntry";
import { ScreenHeader } from "../../../ui/ScreenHeader";

const PIN_LENGTH = 4;

type Step = "current" | "new" | "confirm";

/**
 * The guard changes the shift PIN in two steps. Step 1 (not designed)
 * checks the current PIN on the phone; a wrong one counts toward the
 * device lock. Step 2 takes the new PIN, then the same PIN again, and
 * "Save new PIN" sends both to the platform. Online only: with no signal
 * the keypad and the button are disabled under "Connect to change your
 * PIN."
 */
export function GuardChangePin() {
  const navigation = useNavigation<GuardStackNavigation>();
  const showToast = useToast();
  const isOffline = useDeviceStore(
    (device) => device.connectivity === "offline",
  );
  const [step, setStep] = useState<Step>("current");
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [entry, setEntry] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [isBusy, setIsBusy] = useState(false);

  function leave() {
    navigation.goBack();
  }
  useHardwareBack(leave);

  function showWrongEntry(errorMessage: string, nextStep: Step) {
    setMessage(errorMessage);
    setShakeSignal((signal) => signal + 1);
    setEntry("");
    setStep(nextStep);
  }

  async function handleEntry(enteredPin: string) {
    setEntry(enteredPin);
    if (enteredPin.length > 0) {
      setMessage(undefined);
    }
    if (enteredPin.length < PIN_LENGTH || isBusy) {
      return;
    }
    if (step === "current") {
      setIsBusy(true);
      const outcome = await verifyCurrentPin(enteredPin);
      setIsBusy(false);
      if (outcome.kind === "wrong") {
        showWrongEntry(
          copy.changePin.wrongCurrent(outcome.triesLeft),
          "current",
        );
      } else if (outcome.kind === "locked") {
        showWrongEntry(copy.loginPin.wrongPin, "current");
        leave();
      } else {
        setCurrentPin(enteredPin);
        setEntry("");
        setStep("new");
      }
    } else if (step === "new") {
      if (enteredPin === currentPin) {
        showWrongEntry(copy.changePin.sameAsCurrent, "new");
        return;
      }
      setNewPin(enteredPin);
      setEntry("");
      setStep("confirm");
    } else if (enteredPin !== newPin) {
      setNewPin("");
      showWrongEntry(copy.changePin.mismatch, "new");
    }
  }

  async function handleSavePress() {
    if (isBusy || step !== "confirm" || entry !== newPin) {
      return;
    }
    setIsBusy(true);
    const outcome = await changeShiftPin(currentPin, newPin);
    setIsBusy(false);
    switch (outcome.kind) {
      case "changed":
        showToast(copy.changePin.changed);
        leave();
        break;
      case "weak":
        setNewPin("");
        showWrongEntry(copy.changePin.weak, "new");
        break;
      case "wrongCurrent":
        setCurrentPin("");
        setNewPin("");
        showWrongEntry(
          copy.changePin.wrongCurrent(outcome.triesLeft),
          "current",
        );
        break;
      case "locked":
        leave();
        break;
      case "offline":
        // The banner says why; the entry is kept for when signal returns.
        break;
      case "failed":
        setMessage(outcome.message);
        break;
    }
  }

  const canSave =
    step === "confirm" && entry.length === PIN_LENGTH && entry === newPin;

  return (
    <Screen
      isScrollable={false}
      contentStyle={styles.content}
      footer={
        <Button
          label={copy.changePin.save}
          isLoading={isBusy && step === "confirm"}
          disabled={!canSave || isOffline}
          onPress={() => void handleSavePress()}
        />
      }
    >
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={leave}
        title={copy.changePin.title}
      />
      <AppText tone="secondary" accessibilityLiveRegion="polite">
        {step === "current"
          ? copy.changePin.stepCurrent
          : step === "new"
            ? copy.changePin.stepNew
            : copy.changePin.confirm}
      </AppText>
      {isOffline ? (
        <Banner
          tone="check"
          announce="status"
          message={copy.changePin.offline}
        />
      ) : null}
      <View style={styles.spacer} />
      <PinEntry
        value={entry}
        onChangeValue={(enteredPin) => void handleEntry(enteredPin)}
        errorMessage={message}
        isDisabled={isBusy || isOffline}
        shakeSignal={shakeSignal}
        digitsLabel={copy.common.digitsEntered}
        deleteLabel={copy.common.deleteKey}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 20 },
  spacer: { flex: 1 },
});
