import type { AppError } from "@gatepass/api-client";
import { AppText, BottomSheet, PinPad } from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { generalErrorMessage } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";

interface PinConfirmSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the four digits; the caller verifies them. */
  onPinEntered: (pin: string) => void;
  isChecking: boolean;
  /** The refusal of the last PIN, if any (`PIN_INVALID`, `PIN_LOCKED`, …). */
  error: AppError | null;
}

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
  return generalErrorMessage(error);
}

/**
 * "Confirm with app PIN": the step-up the platform asks for before a payout
 * account is replaced (ADR-09). Not designed (TICKETS LND-118). The digits
 * are held only while they are typed.
 */
export function PinConfirmSheet({
  isOpen,
  onClose,
  onPinEntered,
  isChecking,
  error,
}: PinConfirmSheetProps) {
  const [pin, setPin] = useState("");
  const [shakeSignal, setShakeSignal] = useState(0);
  const isLocked = error?.code === "PIN_LOCKED";

  // A refused PIN is typed again from the first digit.
  useEffect(() => {
    if (error !== null) {
      setPin("");
      setShakeSignal((currentSignal) => currentSignal + 1);
    }
  }, [error]);

  useEffect(() => {
    if (!isOpen) {
      setPin("");
    }
  }, [isOpen]);

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.pinSheet.title}
      isDismissible={!isChecking}
    >
      <View style={styles.content}>
        <AppText tone="secondary">{copy.pinSheet.body}</AppText>
        <PinPad
          value={pin}
          onChangeValue={setPin}
          onComplete={onPinEntered}
          error={pin.length === 0 ? pinErrorMessage(error) : undefined}
          isDisabled={isChecking || isLocked}
          shakeSignal={shakeSignal}
          enteredLabel={copy.createPin.pinEntered}
          deleteLabel={copy.createPin.deleteKey}
        />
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
