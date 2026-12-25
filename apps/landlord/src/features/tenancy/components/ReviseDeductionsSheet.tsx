import type { Schema } from "@gatepass/api-client";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  TextArea,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { copy } from "../../../shared/copy/en";
import { OfflineWriteNotice } from "../../../shared/states/OfflineWriteNotice";
import { useDeductionList } from "../hooks/useDeductionList";
import {
  REVISION_NOTE_MAXIMUM_LENGTH,
  refundLeftForDeduction,
  reviseDeductionsRequest,
} from "../model/endTenancyForm";
import { EndTenancyDeductionSheet } from "./EndTenancyDeductionSheet";
import { EndTenancyDepositCard } from "./EndTenancyDepositCard";

interface ReviseDeductionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  depositKobo: number;
  /** The deductions as the platform holds them; every opening starts from these. */
  savedDeductions: readonly Schema<"LandlordDeduction">[];
  tenantFirstName: string;
  isSaving: boolean;
  /** The phone is offline: saving is off. */
  isOffline: boolean;
  /** Shown above the button when the save failed. */
  errorMessage: string | null;
  /** Shown inside the deposit card, e.g. the deductions exceed the deposit. */
  deductionsError: string | undefined;
  onSave: (revision: Schema<"LandlordReviseDeductionsRequest">) => void;
}

/**
 * "Edit deductions" on 118 while a tenancy is ending (not designed): the
 * deposit ledger of 124 with the saved deductions, a note to the tenant
 * and "Save deductions". The tenant is told and has to agree again.
 */
export function ReviseDeductionsSheet({
  isOpen,
  onClose,
  depositKobo,
  savedDeductions,
  tenantFirstName,
  isSaving,
  isOffline,
  errorMessage,
  deductionsError,
  onSave,
}: ReviseDeductionsSheetProps) {
  const {
    deductions,
    addDeduction,
    updateDeduction,
    removeDeduction,
    replaceDeductions,
  } = useDeductionList();
  const [note, setNote] = useState("");
  const [isDeductionSheetOpen, setIsDeductionSheetOpen] = useState(false);
  /** The row open in the sheet; `null` while a new deduction is added. */
  const [editedDeductionId, setEditedDeductionId] = useState<string | null>(
    null,
  );

  // Every opening starts from what is saved. The saved list is left out of
  // the dependencies on purpose: a refetch must not undo what was typed.
  useEffect(() => {
    if (isOpen) {
      replaceDeductions(savedDeductions);
      setNote("");
      setIsDeductionSheetOpen(false);
      setEditedDeductionId(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, replaceDeductions]);

  const editedDeduction =
    deductions.find((deduction) => deduction.localId === editedDeductionId) ??
    null;

  function openDeductionSheet(localId: string | null) {
    setEditedDeductionId(localId);
    setIsDeductionSheetOpen(true);
  }

  return (
    <>
      <BottomSheet
        // One sheet at a time: this one waits under the deduction sheet.
        isOpen={isOpen && !isDeductionSheetOpen}
        onClose={onClose}
        title={copy.s118.editDeductionsTitle}
        isDismissible={!isSaving}
      >
        <ScrollView
          contentContainerStyle={styles.sheet}
          keyboardShouldPersistTaps="handled"
        >
          <AppText variant="bodySmall" tone="secondary">
            {copy.s118.editDeductionsIntro(tenantFirstName)}
          </AppText>
          <EndTenancyDepositCard
            depositKobo={depositKobo}
            deductions={deductions}
            isDisabled={isSaving}
            onAddPress={() => openDeductionSheet(null)}
            onEditPress={openDeductionSheet}
            onRemovePress={removeDeduction}
            error={deductionsError}
          />
          <TextArea
            label={copy.s118.editDeductionsNote(tenantFirstName)}
            value={note}
            onChangeText={setNote}
            maximumLength={REVISION_NOTE_MAXIMUM_LENGTH}
            editable={!isSaving}
          />
          {errorMessage ? (
            <Banner tone="deny" announce="alert" message={errorMessage} />
          ) : null}
          <OfflineWriteNotice />
          <Button
            label={copy.s118.saveDeductions}
            isLoading={isSaving}
            disabled={isOffline}
            onPress={() => onSave(reviseDeductionsRequest(deductions, note))}
          />
        </ScrollView>
      </BottomSheet>
      <EndTenancyDeductionSheet
        isOpen={isOpen && isDeductionSheetOpen}
        onClose={() => setIsDeductionSheetOpen(false)}
        deduction={editedDeduction}
        remainingRefundKobo={refundLeftForDeduction(
          depositKobo,
          deductions,
          editedDeductionId,
        )}
        onSave={(deduction) => {
          if (editedDeduction === null) {
            addDeduction(deduction);
          } else {
            updateDeduction(editedDeduction.localId, deduction);
          }
        }}
        onRemove={() => {
          if (editedDeductionId !== null) {
            removeDeduction(editedDeductionId);
          }
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 14, paddingBottom: 8 },
});
