import { formatNaira } from "@gatepass/core";
import {
  BottomSheet,
  Button,
  MoneyField,
  TextField,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import {
  DEDUCTION_LABEL_MAXIMUM_LENGTH,
  checkDeduction,
} from "../model/endTenancyForm";

interface EndTenancyDeductionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** The deposit less the deductions so far: the most this one may be. */
  remainingRefundKobo: number;
  onAdd: (deduction: { label: string; amountKobo: number }) => void;
}

/**
 * "Add deduction": what for and how much. Not designed (TICKETS LND-171).
 * The amount must be above zero and not more than what is left to refund.
 */
export function EndTenancyDeductionSheet({
  isOpen,
  onClose,
  remainingRefundKobo,
  onAdd,
}: EndTenancyDeductionSheetProps) {
  const [label, setLabel] = useState("");
  const [amountText, setAmountText] = useState("");
  const [hasTriedToAdd, setHasTriedToAdd] = useState(false);

  // Every opening starts empty.
  useEffect(() => {
    if (isOpen) {
      setLabel("");
      setAmountText("");
      setHasTriedToAdd(false);
    }
  }, [isOpen]);

  const check = checkDeduction(label, amountText, remainingRefundKobo);
  const problem = hasTriedToAdd && !check.isValid ? check.problem : null;

  function add() {
    setHasTriedToAdd(true);
    if (check.isValid) {
      onAdd({ label: label.trim(), amountKobo: check.amountKobo });
      onClose();
    }
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.s124.deductionSheetTitle}
    >
      <View style={styles.sheet}>
        <TextField
          label={copy.s124.deductionWhatFor}
          isRequired
          value={label}
          onChangeText={setLabel}
          maxLength={DEDUCTION_LABEL_MAXIMUM_LENGTH}
          autoCapitalize="sentences"
          returnKeyType="next"
          error={
            problem === "LABEL" ? copy.s124.deductionLabelRequired : undefined
          }
        />
        <MoneyField
          label={copy.s124.deductionAmount}
          isRequired
          value={amountText}
          onChangeValue={setAmountText}
          returnKeyType="done"
          onSubmitEditing={add}
          error={
            problem === "AMOUNT"
              ? copy.s124.deductionAmountRequired
              : problem === "ABOVE_REFUND"
                ? copy.s124.deductionAboveRefund(
                    formatNaira(remainingRefundKobo),
                  )
                : undefined
          }
        />
        <Button label={copy.s124.deductionAdd} onPress={add} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 16, paddingBottom: 8 },
});
