// 124 · End tenancy (EndTenancy.dc.html)
import type { AppError, Schema } from "@gatepass/api-client";
import { firstNameOf, formatDate, todayDayKey } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  ConfirmSheet,
  DateField,
  EmptyState,
  HeaderBar,
  KeyValueCard,
  RadioCardList,
  Screen,
  SectionHeading,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  ToggleRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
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
import { EndTenancyDeductionSheet } from "../components/EndTenancyDeductionSheet";
import { EndTenancyDepositCard } from "../components/EndTenancyDepositCard";
import { useDeductionList } from "../hooks/useDeductionList";
import { useEndTenancy } from "../hooks/useTenancyMutations";
import { useTenancy } from "../hooks/useTenancyQueries";
import {
  END_TENANCY_REASON_OPTIONS,
  type EndTenancyFormValues,
  MOVE_OUT_PHOTO_LIMIT,
  endTenancyDefaultValues,
  endTenancyFormSchema,
  endTenancyRequestFromForm,
  isSoonerThanNoticePeriod,
  refundLeftForDeduction,
  refusedEndTenancyFields,
} from "../model/endTenancyForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const NOTICE_LETTER_KINDS = ["pdf"] as const;
const MOVE_OUT_PHOTO_KINDS = ["image"] as const;

/**
 * Ends a tenancy: reason, notice and move-out dates, the notice letter,
 * deductions from the caution deposit, move-out photos, and whether gate
 * access stops and the unit becomes vacant. The tenant is told at once and
 * has to agree to the deductions before the refund goes out. Landlord only.
 */
export function EndTenancyScreen() {
  const route = useLandlordRoute<"EndTenancy">();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const tenancyId = route.params?.tenancyId ?? null;
  const unitId = route.params?.unitId ?? null;
  const tenancyQuery = useTenancy(tenancyId);
  const goBack = useBackWithFallback(() => {
    if (unitId !== null) {
      destinations.openUnitDetail(unitId);
    } else {
      destinations.openProperties();
    }
  });

  if (tenancyQuery.data) {
    return (
      <EndTenancyForm
        tenancy={tenancyQuery.data}
        onTenancyChanged={() => void tenancyQuery.refetch()}
      />
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={copy.s124.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      {tenancyQuery.isError ? (
        <LoadFailedState
          error={tenancyQuery.error}
          onRetryPress={() => void tenancyQuery.refetch()}
          isRetrying={tenancyQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.s124.loading}>
          <SkeletonKeyValueCard rowCount={3} />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonKeyValueCard rowCount={3} />
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface EndTenancyFormProps {
  tenancy: Schema<"LandlordTenancy">;
  /** The platform said the tenancy is no longer in the state the form assumed. */
  onTenancyChanged: () => void;
}

function EndTenancyForm({ tenancy, onTenancyChanged }: EndTenancyFormProps) {
  const theme = useTheme();
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const endTenancy = useEndTenancy();
  const isOffline = useWritesDisabledOffline();
  const { deductions, addDeduction, updateDeduction, removeDeduction } =
    useDeductionList();
  const [isDeductionSheetOpen, setIsDeductionSheetOpen] = useState(false);
  /** The row open in the sheet; `null` while a new deduction is added. */
  const [editedDeductionId, setEditedDeductionId] = useState<string | null>(
    null,
  );
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [submitError, setSubmitError] = useState<AppError | null>(null);
  /** A problem that stops the form before it is sent (files still going up). */
  const [blockingNotice, setBlockingNotice] = useState<string | null>(null);

  const noticeLetter = useFileUploads({
    purpose: "NOTICE_LETTER",
    acceptedKinds: NOTICE_LETTER_KINDS,
    maximumCount: 1,
  });
  const moveOutPhotos = useFileUploads({
    purpose: "EVIDENCE",
    acceptedKinds: MOVE_OUT_PHOTO_KINDS,
    maximumCount: MOVE_OUT_PHOTO_LIMIT,
  });

  const { control, handleSubmit, formState, setError, getValues } =
    useForm<EndTenancyFormValues>({
      resolver: zodResolver(endTenancyFormSchema),
      mode: "onTouched",
      defaultValues: endTenancyDefaultValues(tenancy),
    });
  const noticeServedOn = useWatch({ control, name: "noticeServedOn" });
  const moveOutOn = useWatch({ control, name: "moveOutOn" });

  const isSubmitting = endTenancy.isPending;
  const hasUnsavedChanges =
    formState.isDirty ||
    deductions.length > 0 ||
    noticeLetter.files.length > 0 ||
    moveOutPhotos.files.length > 0;
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    hasUnsavedChanges && !isSubmitting,
  );
  const goBack = useBackWithFallback(() =>
    destinations.openUnitDetail(tenancy.unitId),
  );

  const firstName =
    firstNameOf(tenancy.tenant.name) || copy.s124.tenantFallback;
  const todayKey = todayDayKey();
  const depositKobo = tenancy.terms.depositKobo;
  const editedDeduction =
    deductions.find((deduction) => deduction.localId === editedDeductionId) ??
    null;
  const canBeEnded = tenancy.status === "ACTIVE";
  const noticeLetterFile = noticeLetter.files[0];

  function openDeductionSheet(localId: string | null) {
    setEditedDeductionId(localId);
    setIsDeductionSheetOpen(true);
  }

  function saveDeduction(deduction: { label: string; amountKobo: number }) {
    setSubmitError(null);
    if (editedDeduction === null) {
      addDeduction(deduction);
    } else {
      updateDeduction(editedDeduction.localId, deduction);
    }
  }

  function removeDeductionRow(localId: string) {
    setSubmitError(null);
    removeDeduction(localId);
  }

  /** "End tenancy": checks the form and the files, then asks to confirm. */
  const askToConfirm = handleSubmit(() => {
    setSubmitError(null);
    if (noticeLetter.isUploading || moveOutPhotos.isUploading) {
      setBlockingNotice(copy.uploads.stillUploading);
      return;
    }
    if (noticeLetter.hasFailedFile || moveOutPhotos.hasFailedFile) {
      setBlockingNotice(copy.s124.failedFile);
      return;
    }
    setBlockingNotice(null);
    setIsConfirmOpen(true);
  }, announceFirstInvalidField);

  function submit() {
    const formValues = getValues();
    const ending = endTenancyRequestFromForm(formValues, {
      deductions,
      noticeLetterFileId: noticeLetter.readyFileIds[0],
      photoFileIds: moveOutPhotos.readyFileIds,
    });
    if (ending === null) {
      setIsConfirmOpen(false);
      return;
    }
    setSubmitError(null);
    endTenancy.mutate(
      { tenancyId: tenancy.id, ending },
      {
        onSuccess(endResult) {
          setIsConfirmOpen(false);
          allowLeaving();
          navigation.replace("TenancyEnding", {
            firstName,
            moveOutOn: ending.moveOutOn,
            refundKobo: endResult.refundKobo,
            depositKobo,
            hasDeductions: ending.deductions.length > 0,
            stopAccessOnMoveOut: ending.stopAccessOnMoveOut ?? true,
            propertyId: tenancy.propertyId,
            propertyName: tenancy.propertyName,
            unitId: tenancy.unitId,
          });
        },
        onError(thrownValue) {
          setIsConfirmOpen(false);
          const error = toAppError(thrownValue);
          const refusedFields = refusedEndTenancyFields(error);
          if (refusedFields.length > 0) {
            for (const refusedField of refusedFields) {
              setError(refusedField.field, {
                message: refusedField.message ?? copy.s124.fieldRefused,
              });
            }
            return;
          }
          if (error.code === "INVALID_STATE_TRANSITION") {
            onTenancyChanged();
          }
          setSubmitError(error);
        },
      },
    );
  }

  const submitErrorMessage =
    submitError === null || submitError.code === "DEDUCTIONS_EXCEED_DEPOSIT"
      ? null
      : submitError.code === "INVALID_STATE_TRANSITION"
        ? copy.states.changedWhileAway
        : submitError.isNetworkError
          ? copy.states.offlineWrite
          : generalErrorMessage(submitError);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s124.endTenancy}
            disabled={!canBeEnded || isOffline}
            isLoading={isSubmitting}
            onPress={() => void askToConfirm()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s124.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <View style={styles.content}>
        <KeyValueCard
          rows={[
            {
              label: copy.s124.tenant,
              value: copy.s124.tenantAndUnit(
                tenancy.tenant.name,
                tenancy.unitLabel,
              ),
            },
            {
              label: copy.s124.tenancyEnds,
              value: formatDate(tenancy.endsOn),
            },
            {
              label: copy.s124.noticePeriod,
              value: copy.s124.noticePeriodMonths(tenancy.noticePeriodMonths),
            },
          ]}
        />
        {!canBeEnded ? (
          <EmptyState
            icon="info"
            title={
              submitError?.code === "INVALID_STATE_TRANSITION"
                ? copy.states.changedWhileAway
                : copy.s124.notEndable
            }
          />
        ) : (
          <>
            <View style={styles.labelled}>
              <AppText variant="label" weight="semiBold" tone="label">
                {copy.s124.reason}
                <AppText variant="label" tone="deny">
                  {" *"}
                </AppText>
              </AppText>
              <Controller
                control={control}
                name="reason"
                render={({ field }) => (
                  <RadioCardList
                    accessibilityLabel={copy.s124.reason}
                    options={END_TENANCY_REASON_OPTIONS}
                    value={field.value}
                    isDisabled={isSubmitting}
                    onChangeValue={field.onChange}
                  />
                )}
              />
            </View>
            <View style={styles.labelled}>
              <View style={styles.dates}>
                <View style={styles.date}>
                  <Controller
                    control={control}
                    name="noticeServedOn"
                    render={({ field, fieldState }) => (
                      <DateField
                        label={copy.s124.noticeServed}
                        isRequired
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
                <View style={styles.date}>
                  <Controller
                    control={control}
                    name="moveOutOn"
                    render={({ field, fieldState }) => (
                      <DateField
                        label={copy.s124.moveOutDate}
                        isRequired
                        value={field.value}
                        minimumDayKey={todayKey}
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
              </View>
              {isSoonerThanNoticePeriod(
                noticeServedOn,
                moveOutOn,
                tenancy.noticePeriodMonths,
              ) ? (
                <Banner
                  tone="check"
                  variant="row"
                  icon="warning"
                  message={copy.s124.soonerThanNotice(
                    tenancy.noticePeriodMonths,
                  )}
                />
              ) : null}
            </View>
            <View style={styles.labelled}>
              <AppText variant="label" weight="semiBold" tone="label">
                {copy.s124.noticeLetter}
              </AppText>
              {noticeLetterFile ? (
                <UploadedFileRow
                  file={noticeLetterFile}
                  isPdfOnly
                  note={
                    noticeServedOn
                      ? copy.s124.servedOn(formatDate(noticeServedOn))
                      : undefined
                  }
                  onRetryPress={() =>
                    noticeLetter.retryFile(noticeLetterFile.localId)
                  }
                  onRemovePress={() =>
                    noticeLetter.removeFile(noticeLetterFile.localId)
                  }
                />
              ) : (
                <FileUploadZone
                  uploads={noticeLetter}
                  icon="document"
                  title={copy.s124.addNoticeLetter}
                  detail={copy.s124.addNoticeLetterDetail}
                  isDisabled={isSubmitting}
                />
              )}
              {noticeLetter.pickFailure ? (
                <Banner
                  tone="deny"
                  variant="row"
                  announce="alert"
                  message={uploadFailureMessage(noticeLetter.pickFailure, true)}
                />
              ) : null}
            </View>
            <View style={styles.labelled}>
              <SectionHeading
                title={copy.s124.cautionDeposit}
                variant="form"
                note={copy.s124.cautionDepositNote}
              />
              <EndTenancyDepositCard
                depositKobo={depositKobo}
                deductions={deductions}
                isDisabled={isSubmitting}
                onAddPress={() => openDeductionSheet(null)}
                onEditPress={openDeductionSheet}
                onRemovePress={removeDeductionRow}
                error={
                  submitError?.code === "DEDUCTIONS_EXCEED_DEPOSIT"
                    ? copy.s124.deductionsExceedDeposit
                    : undefined
                }
              />
            </View>
            <View style={styles.labelled}>
              <AppText variant="label" weight="semiBold" tone="label">
                {copy.s124.moveOutPhotos}
              </AppText>
              {moveOutPhotos.files.map((photo) => (
                <UploadedFileRow
                  key={photo.localId}
                  file={photo}
                  onRetryPress={() => moveOutPhotos.retryFile(photo.localId)}
                  onRemovePress={() => moveOutPhotos.removeFile(photo.localId)}
                />
              ))}
              {moveOutPhotos.canAddMore ? (
                <FileUploadZone
                  uploads={moveOutPhotos}
                  icon="image"
                  title={copy.s124.addPhotos}
                  detail={copy.s124.addPhotosDetail}
                  isDisabled={isSubmitting}
                />
              ) : null}
              {moveOutPhotos.pickFailure ? (
                <Banner
                  tone="deny"
                  variant="row"
                  announce="alert"
                  message={uploadFailureMessage(moveOutPhotos.pickFailure)}
                />
              ) : null}
            </View>
            <Card isPadded={false}>
              <View style={styles.toggle}>
                <Controller
                  control={control}
                  name="stopAccessOnMoveOut"
                  render={({ field }) => (
                    <ToggleRow
                      title={copy.s124.stopGateAccess}
                      detail={copy.s124.stopGateAccessDetail(firstName)}
                      isOn={field.value}
                      onChangeOn={field.onChange}
                      isDisabled={isSubmitting}
                    />
                  )}
                />
              </View>
              <View
                style={[
                  styles.toggle,
                  {
                    borderTopWidth: 1,
                    borderTopColor: theme.colors.hairline,
                  },
                ]}
              >
                <Controller
                  control={control}
                  name="markVacantAfter"
                  render={({ field }) => (
                    <ToggleRow
                      title={copy.s124.markVacant(tenancy.unitLabel)}
                      detail={copy.s124.markVacantDetail}
                      isOn={field.value}
                      onChangeOn={field.onChange}
                      isDisabled={isSubmitting}
                    />
                  )}
                />
              </View>
            </Card>
            {blockingNotice ? (
              <Banner tone="check" announce="alert" message={blockingNotice} />
            ) : null}
            {submitErrorMessage ? (
              <Banner
                tone="deny"
                announce="alert"
                message={submitErrorMessage}
              />
            ) : null}
          </>
        )}
      </View>
      <EndTenancyDeductionSheet
        isOpen={isDeductionSheetOpen}
        onClose={() => setIsDeductionSheetOpen(false)}
        deduction={editedDeduction}
        remainingRefundKobo={refundLeftForDeduction(
          depositKobo,
          deductions,
          editedDeductionId,
        )}
        onSave={saveDeduction}
        onRemove={() => {
          if (editedDeductionId !== null) {
            removeDeductionRow(editedDeductionId);
          }
        }}
      />
      <ConfirmSheet
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        title={copy.s124.confirmTitle(
          firstName,
          moveOutOn ? formatDate(moveOutOn) : "",
        )}
        body={copy.s124.confirmBody(firstName)}
        confirmLabel={copy.s124.endTenancy}
        cancelLabel={copy.common.notNow}
        isDestructive
        isConfirming={isSubmitting}
        onConfirm={submit}
      />
      {unsavedChangesPrompt}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 8, paddingBottom: 16 },
  footer: { gap: 8 },
  labelled: { gap: 8 },
  dates: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  date: { flex: 1 },
  toggle: { paddingHorizontal: 16, paddingVertical: 14 },
});
