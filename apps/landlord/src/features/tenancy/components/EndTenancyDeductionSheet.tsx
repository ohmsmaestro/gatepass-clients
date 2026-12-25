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
  type EndTenancyDeduction,
  checkDeduction,
  deductionAmountText,
} from "../model/endTenancyForm";

interface EndTenancyDeductionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** The row being edited; `null` adds a new deduction. */
  deduction: EndTenancyDeduction | null;
  /**
   * The deposit less the other deductions: the most this one may be. The
   * row being edited is not counted against itself.
   */
  remainingRefundKobo: number;
  onSave: (deduction: { label: string; amountKobo: number }) => void;
  /** Removes the row being edited. */
  onRemove: () => void;
}

/**
 * "Add deduction" / "Edit deduction": what for and how much. Not designed
 * (TICKETS LND-171). The amount must be above zero and not more than what
 * is left to refund. Opened from a row it also offers "Remove deduction".
 */
export function EndTenancyDeductionSheet({
  isOpen,
  onClose,
  deduction,
  remainingRefundKobo,
  onSave,
  onRemove,
}: EndTenancyDeductionSheetProps) {
  const [label, setLabel] = useState("");
  const [amountText, setAmountText] = useState("");
  const [hasTriedToSave, setHasTriedToSave] = useState(false);
  const isEditing = deduction !== null;

  // Every opening starts from the row it was opened for, or empty.
  useEffect(() => {
    if (isOpen) {
      setLabel(deduction?.label ?? "");
      setAmountText(
        deduction === null ? "" : deductionAmountText(deduction.amountKobo),
      );
      setHasTriedToSave(false);
    }
  }, [isOpen, deduction]);

  const check = checkDeduction(label, amountText, remainingRefundKobo);
  const problem = hasTriedToSave && !check.isValid ? check.problem : null;

  function save() {
    setHasTriedToSave(true);
    if (check.isValid) {
      onSave({ label: label.trim(), amountKobo: check.amountKobo });
      onClose();
    }
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEditing
          ? copy.s124.deductionEditSheetTitle
          : copy.s124.deductionSheetTitle
      }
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
          onSubmitEditing={save}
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
        <Button
          label={isEditing ? copy.s124.deductionSave : copy.s124.deductionAdd}
          onPress={save}
        />
        {isEditing ? (
          <Button
            label={copy.s124.deductionRemove}
            variant="destructiveOutline"
            dimension="medium"
            onPress={() => {
              onRemove();
              onClose();
            }}
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 16, paddingBottom: 8 },
});
