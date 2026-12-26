// 130 · Record an off-app payment (RecordPayment.dc.html)
import { firstNameOf, formatNaira, todayDayKey } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  ConfirmSheet,
  DateField,
  EmptyState,
  ErrorState,
  HeaderBar,
  PickerField,
  Screen,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  useToast,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import type { RecordedEntrySnapshot } from "../../../navigation/route-parameters/ledger";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { useSubmissionKey } from "../../../shared/api/submissionKey";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { FileUploadZone } from "../../../shared/uploads/FileUploadZone";
import {
  UploadedFileRow,
  uploadFailureMessage,
} from "../../../shared/uploads/UploadedFileRow";
import { useFileUploads } from "../../../shared/uploads/useFileUploads";
import { AmountDisplay } from "../components/AmountDisplay";
import { ChargePickerSheet } from "../components/ChargePickerSheet";
import { RecordPaymentTenantRow } from "../components/RecordPaymentTenantRow";
import { TenantPickerSheet } from "../components/TenantPickerSheet";
import { WaitingCard } from "../components/WaitingCard";
import {
  useRecordOffAppPayment,
  useWithdrawOffAppPayment,
} from "../hooks/useLedgerMutations";
import {
  useActiveTenancies,
  useOffAppPayment,
} from "../hooks/useLedgerQueries";
import {
  OFF_APP_METHOD_OPTIONS,
  type OffAppMethod,
  type OffAppPayment,
  type OpenCharge,
  type RecordPaymentFormValues,
  type TenancySummary,
  type WaitingRecord,
  amountTextFromKobo,
  balanceAfterConfirmation,
  exceedsChargeBalance,
  offAppPaymentRequestFromForm,
  recordPaymentDefaultValues,
  recordPaymentFormSchema,
  startingCharge,
  tenanciesOwing,
  waitingRecordFromPayment,
  waitingRecordFromSnapshot,
} from "../model/recordPaymentForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const PROOF_KINDS = ["image", "pdf"] as const;

/** A record that was just sent, with what the tenant will owe once they confirm. */
interface SentRecord {
  record: WaitingRecord;
  balanceAfterKobo: number;
}

/**
 * Records money received outside the app (cash, transfer, cheque) against
 * one of a tenant's open charges, with an optional proof; the tenant is
 * asked to confirm it. After sending, the same route shows the waiting
 * state, whose "Done" and back lead to the dashboard (111). Opened from a
 * ledger row with `offAppPaymentId`, it shows that record's waiting card
 * with "Withdraw entry". Back from the form leads to the previous screen,
 * or the ledger (128). The tab bar stays visible.
 */
export function RecordPaymentScreen() {
  const route = useLandlordRoute<"RecordPayment">();
  // Optional chaining: in design preview the route can be opened bare.
  const offAppPaymentId = route.params?.offAppPaymentId;
  if (offAppPaymentId !== undefined) {
    return (
      <RecordedPayment
        offAppPaymentId={offAppPaymentId}
        recordedEntry={route.params?.recordedEntry}
      />
    );
  }
  return (
    <NewPayment
      requestedTenancyId={route.params?.tenancyId}
      requestedChargeId={route.params?.chargeId}
    />
  );
}

interface RecordPaymentFrameProps {
  onBackPress: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Header "Record payment" above the tab bar: no safe area at the bottom. */
function RecordPaymentFrame({
  onBackPress,
  footer,
  children,
}: RecordPaymentFrameProps) {
  return (
    <Screen edges={["top", "left", "right"]} footer={footer}>
      <HeaderBar
        title={copy.s130.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={onBackPress}
      />
      {children}
    </Screen>
  );
}

interface NewPaymentProps {
  requestedTenancyId: string | undefined;
  requestedChargeId: string | undefined;
}

/** The form, then the waiting state of what it sent. */
function NewPayment({
  requestedTenancyId,
  requestedChargeId,
}: NewPaymentProps) {
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openLedger);
  const tenanciesQuery = useActiveTenancies();
  const [sentRecord, setSentRecord] = useState<SentRecord | null>(null);

  /** "Done" and back of the waiting state: this tab returns to the ledger, the app to 111. */
  function leaveToDashboard() {
    if (navigation.getState().index > 0) {
      navigation.popToTop();
    }
    destinations.leaveToDashboard();
  }

  if (sentRecord !== null) {
    return (
      <RecordPaymentFrame
        onBackPress={leaveToDashboard}
        footer={<Button label={copy.s130.done} onPress={leaveToDashboard} />}
      >
        <View style={styles.content}>
          <WaitingCard
            record={sentRecord.record}
            isJustSent
            balanceAfterKobo={sentRecord.balanceAfterKobo}
          />
        </View>
      </RecordPaymentFrame>
    );
  }

  if (tenanciesQuery.data) {
    return (
      <RecordPaymentForm
        tenancies={tenanciesQuery.data}
        requestedTenancyId={requestedTenancyId}
        requestedChargeId={requestedChargeId}
        onBalancesChanged={() => void tenanciesQuery.refetch()}
        onSent={(offAppPayment, owingBeforeKobo) =>
          setSentRecord({
            record: waitingRecordFromPayment(offAppPayment),
            balanceAfterKobo: balanceAfterConfirmation(
              owingBeforeKobo,
              offAppPayment.amountKobo,
            ),
          })
        }
      />
    );
  }

  return (
    <RecordPaymentFrame onBackPress={goBack}>
      <View style={styles.content}>
        {tenanciesQuery.isError ? (
          <LoadFailedState
            error={tenanciesQuery.error}
            onRetryPress={() => void tenanciesQuery.refetch()}
            isRetrying={tenanciesQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.s130.loading}>
            <SkeletonBlock height={72} shape="card" />
            <SkeletonBlock height={96} shape="card" />
            <SkeletonBlock height={48} shape="card" />
            <SkeletonBlock height={54} shape="card" />
            <SkeletonBlock height={64} shape="card" />
          </SkeletonGroup>
        )}
      </View>
    </RecordPaymentFrame>
  );
}

interface RecordPaymentFormProps {
  /** Every active tenancy the signed-in role may record for. */
  tenancies: readonly TenancySummary[];
  requestedTenancyId: string | undefined;
  requestedChargeId: string | undefined;
  /** The platform said a balance is not what the form assumed. */
  onBalancesChanged: () => void;
  /** With what the tenant owed in all before this payment. */
  onSent: (offAppPayment: OffAppPayment, owingBeforeKobo: number) => void;
}

function RecordPaymentForm({
  tenancies,
  requestedTenancyId,
  requestedChargeId,
  onBalancesChanged,
  onSent,
}: RecordPaymentFormProps) {
  const destinations = useLandlordDestinations();
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const recordOffAppPayment = useRecordOffAppPayment();
  const { keyFor, renewKey } = useSubmissionKey();
  const proof = useFileUploads({
    purpose: "PROOF",
    acceptedKinds: PROOF_KINDS,
    maximumCount: 1,
  });

  const [selection, setSelection] = useState<{
    tenancyId: string | null;
    chargeId: string | null;
  }>(() => {
    const requestedTenancy = tenancies.find(
      (tenancy) => tenancy.tenancyId === requestedTenancyId,
    );
    return {
      tenancyId: requestedTenancy?.tenancyId ?? null,
      chargeId: requestedTenancy
        ? (startingCharge(requestedTenancy, requestedChargeId)?.chargeId ??
          null)
        : null,
    };
  });
  // Opened without a tenant: the picker comes first.
  const [isTenantSheetOpen, setIsTenantSheetOpen] = useState(
    selection.tenancyId === null,
  );
  const [isChargeSheetOpen, setIsChargeSheetOpen] = useState(false);
  /** A problem that stops the form before it is sent (the proof). */
  const [blockingNotice, setBlockingNotice] = useState<string | null>(null);

  const tenancy =
    tenancies.find(
      (candidateTenancy) => candidateTenancy.tenancyId === selection.tenancyId,
    ) ?? null;
  const charge =
    tenancy?.openCharges.find(
      (openCharge) => openCharge.chargeId === selection.chargeId,
    ) ?? null;
  const firstName =
    (tenancy ? firstNameOf(tenancy.tenantName) : "") ||
    copy.s130.tenantFallback;

  const { control, handleSubmit, formState, setError, setValue, clearErrors } =
    useForm<RecordPaymentFormValues>({
      resolver: zodResolver(recordPaymentFormSchema),
      mode: "onTouched",
      defaultValues: recordPaymentDefaultValues(charge),
    });

  const isSubmitting = recordOffAppPayment.isPending;
  const hasUnsavedChanges = formState.isDirty || proof.files.length > 0;
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    hasUnsavedChanges && !isSubmitting,
  );
  const goBack = useBackWithFallback(destinations.openLedger);
  const todayKey = todayDayKey();
  const proofFile = proof.files[0];

  /** The amount follows the charge: its balance, ready to edit. */
  function prefillAmount(nextCharge: OpenCharge | null) {
    setValue(
      "amountText",
      nextCharge === null ? "" : amountTextFromKobo(nextCharge.balanceKobo),
    );
    clearErrors("amountText");
  }

  function chooseTenancy(nextTenancy: TenancySummary) {
    const nextCharge = startingCharge(nextTenancy, undefined);
    setSelection({
      tenancyId: nextTenancy.tenancyId,
      chargeId: nextCharge?.chargeId ?? null,
    });
    prefillAmount(nextCharge);
  }

  function chooseCharge(nextCharge: OpenCharge) {
    setSelection((currentSelection) => ({
      ...currentSelection,
      chargeId: nextCharge.chargeId,
    }));
    prefillAmount(nextCharge);
  }

  function showExceedsBalance(balanceKobo: number) {
    setError("amountText", {
      message: copy.s130.exceedsBalance(firstName, formatNaira(balanceKobo)),
    });
  }

  function send(
    offAppPayment: NonNullable<ReturnType<typeof offAppPaymentRequestFromForm>>,
    owingBeforeKobo: number,
    isRetryWithNewKey: boolean,
  ) {
    recordOffAppPayment.mutate(
      { offAppPayment, idempotencyKey: keyFor(offAppPayment) },
      {
        onSuccess(recordedPayment) {
          renewKey();
          allowLeaving();
          onSent(recordedPayment, owingBeforeKobo);
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "IDEMPOTENCY_KEY_REUSED") {
            // The key belongs to an older form: a new one, tried once.
            renewKey();
            if (!isRetryWithNewKey) {
              send(offAppPayment, owingBeforeKobo, true);
              return;
            }
          }
          if (error.code === "OFFAPP_EXCEEDS_BALANCE") {
            showExceedsBalance(owingBeforeKobo);
            onBalancesChanged();
            return;
          }
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : generalErrorMessage(error),
          );
        },
      },
    );
  }

  const submit = handleSubmit((formValues) => {
    if (tenancy === null || charge === null) {
      return;
    }
    if (proof.isUploading) {
      setBlockingNotice(copy.uploads.stillUploading);
      return;
    }
    if (proof.hasFailedFile) {
      setBlockingNotice(copy.s130.proofFailed);
      return;
    }
    setBlockingNotice(null);
    if (exceedsChargeBalance(formValues.amountText, charge)) {
      showExceedsBalance(charge.balanceKobo);
      return;
    }
    const offAppPayment = offAppPaymentRequestFromForm(formValues, {
      tenancyId: tenancy.tenancyId,
      chargeId: charge.chargeId,
      proofFileId: proof.readyFileIds[0],
    });
    if (offAppPayment !== null) {
      // "Their balance drops to …" is about everything the tenant owes
      // ("Owes ₦1,700,000" above), not only the charge being paid.
      send(offAppPayment, tenancy.owingKobo, false);
    }
  }, announceFirstInvalidField);

  return (
    <RecordPaymentFrame
      onBackPress={goBack}
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={tenancy ? copy.s130.send(firstName) : copy.s130.sendNoTenant}
            disabled={isOffline || tenancy === null || charge === null}
            isLoading={isSubmitting}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <View style={styles.content}>
        <AppText variant="bodySmall" tone="secondary">
          {copy.s130.intro}
        </AppText>
        <RecordPaymentTenantRow
          tenancy={tenancy}
          isDisabled={isSubmitting}
          onChangePress={() => setIsTenantSheetOpen(true)}
        />
        {tenancy !== null && charge === null ? (
          <EmptyState icon="check" title={copy.s130.nothingOwing(firstName)} />
        ) : null}
        {tenancy !== null && charge !== null ? (
          <>
            <Controller
              control={control}
              name="amountText"
              render={({ field, fieldState }) => (
                <AmountDisplay
                  label={copy.s130.amountReceived}
                  value={field.value}
                  onChangeValue={field.onChange}
                  onBlur={field.onBlur}
                  isDisabled={isSubmitting}
                  error={fieldState.error?.message}
                />
              )}
            />
            <View style={styles.labelled}>
              <AppText variant="label" weight="semiBold" tone="label">
                {copy.s130.methodQuestion}
              </AppText>
              <Controller
                control={control}
                name="method"
                render={({ field }) => (
                  <SegmentedControl<OffAppMethod>
                    accessibilityLabel={copy.s130.methodQuestion}
                    options={OFF_APP_METHOD_OPTIONS}
                    value={field.value}
                    isDisabled={isSubmitting}
                    onChangeValue={field.onChange}
                  />
                )}
              />
            </View>
            <View style={styles.columns}>
              <View style={styles.column}>
                <Controller
                  control={control}
                  name="receivedOn"
                  render={({ field, fieldState }) => (
                    <DateField
                      label={copy.s130.dateReceived}
                      value={field.value}
                      maximumDayKey={todayKey}
                      isDisabled={isSubmitting}
                      error={fieldState.error?.message}
                      previousMonthAccessibilityLabel={
                        copy.datePicker.previousMonth
                      }
                      nextMonthAccessibilityLabel={copy.datePicker.nextMonth}
                      onChangeValue={field.onChange}
                    />
                  )}
                />
              </View>
              <View style={styles.column}>
                <PickerField
                  label={copy.s130.chargeLabel}
                  value={charge.label}
                  placeholder={copy.s130.chargePlaceholder}
                  isDisabled={isSubmitting}
                  onPress={() => setIsChargeSheetOpen(true)}
                />
              </View>
            </View>
            <View style={styles.labelled}>
              <AppText variant="label" weight="semiBold" tone="label">
                {copy.s130.proofLabel}
              </AppText>
              {proofFile ? (
                <UploadedFileRow
                  file={proofFile}
                  note={copy.s130.proofNote}
                  onRetryPress={() => proof.retryFile(proofFile.localId)}
                  onRemovePress={() => {
                    setBlockingNotice(null);
                    proof.removeFile(proofFile.localId);
                  }}
                />
              ) : (
                <FileUploadZone
                  uploads={proof}
                  icon="image"
                  title={copy.s130.proofPrompt}
                  detail={copy.uploads.acceptedTypesAndSize}
                  isDisabled={isSubmitting}
                />
              )}
              {proof.pickFailure ? (
                <Banner
                  tone="deny"
                  variant="row"
                  announce="alert"
                  message={uploadFailureMessage(proof.pickFailure)}
                />
              ) : null}
            </View>
            {blockingNotice ? (
              <Banner tone="check" announce="alert" message={blockingNotice} />
            ) : null}
          </>
        ) : null}
      </View>
      <TenantPickerSheet
        isOpen={isTenantSheetOpen}
        onClose={() => setIsTenantSheetOpen(false)}
        tenancies={tenanciesOwing(tenancies)}
        selectedTenancyId={selection.tenancyId}
        onSelect={chooseTenancy}
      />
      <ChargePickerSheet
        isOpen={isChargeSheetOpen}
        onClose={() => setIsChargeSheetOpen(false)}
        charges={tenancy?.openCharges ?? []}
        selectedChargeId={selection.chargeId}
        onSelect={chooseCharge}
      />
      {unsavedChangesPrompt}
    </RecordPaymentFrame>
  );
}

interface RecordedPaymentProps {
  offAppPaymentId: string;
  /** What the ledger row showed, for when the record cannot be read. */
  recordedEntry: RecordedEntrySnapshot | undefined;
}

/**
 * The waiting card of a record sent earlier, opened from its ledger row:
 * while the tenant has not answered it can be withdrawn. "Done" and back
 * lead to the previous screen, or the ledger.
 */
function RecordedPayment({
  offAppPaymentId,
  recordedEntry,
}: RecordedPaymentProps) {
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openLedger);
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const offAppPaymentQuery = useOffAppPayment(offAppPaymentId);
  const withdrawOffAppPayment = useWithdrawOffAppPayment();
  const [isWithdrawConfirmOpen, setIsWithdrawConfirmOpen] = useState(false);

  // The record as the platform has it; otherwise as the ledger row showed it.
  const record: WaitingRecord | null = offAppPaymentQuery.data
    ? waitingRecordFromPayment(offAppPaymentQuery.data)
    : recordedEntry
      ? waitingRecordFromSnapshot(offAppPaymentId, recordedEntry)
      : null;
  const canWithdraw =
    record !== null &&
    record.status === "AWAITING_TENANT" &&
    record.isWithdrawable;

  function withdraw() {
    withdrawOffAppPayment.mutate(offAppPaymentId, {
      onSuccess() {
        setIsWithdrawConfirmOpen(false);
        showToast(copy.s130.withdrawn);
        goBack();
      },
      onError(thrownValue) {
        setIsWithdrawConfirmOpen(false);
        const error = toAppError(thrownValue);
        if (error.code === "OFFAPP_ALREADY_ANSWERED") {
          // The hook refetches the ledger and this record.
          showToast(copy.s130.alreadyAnswered);
          return;
        }
        showToast(
          error.isNetworkError
            ? copy.states.offlineWrite
            : generalErrorMessage(error),
        );
      },
    });
  }

  if (record === null) {
    return (
      <RecordPaymentFrame onBackPress={goBack}>
        <View style={styles.content}>
          {offAppPaymentQuery.isError ? (
            <LoadFailedState
              error={offAppPaymentQuery.error}
              onRetryPress={() => void offAppPaymentQuery.refetch()}
              isRetrying={offAppPaymentQuery.isFetching}
            />
          ) : offAppPaymentQuery.isPending ? (
            <SkeletonGroup accessibilityLabel={copy.s130.loadingEntry}>
              <SkeletonBlock height={130} shape="card" />
              <SkeletonBlock height={44} shape="card" />
              <SkeletonBlock height={44} shape="card" />
            </SkeletonGroup>
          ) : (
            <ErrorState title={copy.states.notFound} />
          )}
        </View>
      </RecordPaymentFrame>
    );
  }

  return (
    <RecordPaymentFrame
      onBackPress={goBack}
      footer={
        <View style={styles.footer}>
          {canWithdraw ? <OfflineWriteNotice /> : null}
          <Button label={copy.s130.done} onPress={goBack} />
          {canWithdraw ? (
            <Button
              label={copy.s130.withdraw}
              variant="destructiveOutline"
              dimension="medium"
              disabled={isOffline}
              onPress={() => setIsWithdrawConfirmOpen(true)}
            />
          ) : null}
        </View>
      }
    >
      <View style={styles.content}>
        <WaitingCard
          record={record}
          isJustSent={false}
          balanceAfterKobo={null}
        />
      </View>
      <ConfirmSheet
        isOpen={isWithdrawConfirmOpen}
        onClose={() => setIsWithdrawConfirmOpen(false)}
        title={copy.s130.withdrawTitle}
        body={copy.s130.withdrawBody(
          firstNameOf(record.tenantName) || copy.s130.tenantFallback,
        )}
        confirmLabel={copy.s130.withdraw}
        cancelLabel={copy.s130.withdrawKeep}
        isDestructive
        isConfirming={withdrawOffAppPayment.isPending}
        onConfirm={withdraw}
      />
    </RecordPaymentFrame>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 4, paddingBottom: 16 },
  labelled: { gap: 8 },
  columns: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  column: { flex: 1 },
  footer: { gap: 8 },
});
