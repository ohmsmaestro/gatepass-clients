// 119 · Invite a tenant (InviteTenant.dc.html)
import type { AppError, Schema } from "@gatepass/api-client";
import {
  addDaysToDayKey,
  formatDate,
  formatRent,
  parseNairaInput,
  periodEndDayKey,
  todayDayKey,
} from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  DateField,
  EmptyState,
  Footnote,
  HeaderBar,
  MessageBubble,
  MessageBubbleStrong,
  MoneyField,
  PhoneField,
  PickerField,
  Screen,
  SectionHeading,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  TextField,
  ToggleRow,
  useToast,
} from "@gatepass/mobile-ui";
import { useSessionStore } from "@gatepass/mobile-shell";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useCan, useLandlordContext } from "../../../shared/access/can";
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
import {
  type AcceptedFileKind,
  useFileUploads,
} from "../../../shared/uploads/useFileUploads";
import { useUnitDetail, useUnitList } from "../../portfolio";
import {
  InviteTenantUnitPickerSheet,
  inviteUnitSummaryLine,
} from "../components/InviteTenantUnitPickerSheet";
import { useCreateTenantInvite } from "../hooks/useTenantInviteMutations";
import {
  buildInviteRequest,
  canPayInInstalments,
  instalmentSchedule,
  instalmentScheduleSentence,
  INVITE_FREQUENCY_OPTIONS,
  INVITE_PAYMENT_PLAN_OPTIONS,
  INVITE_REQUEST_FIELDS,
  INVITE_TENANT_DEFAULT_VALUES,
  type InvitePaymentPlan,
  type InviteRentFrequency,
  type InviteTenantFormValues,
  inviteTenantFormSchema,
  amountFieldText,
  inviteUnitTerms,
  termFieldsFromUnit,
} from "../model/inviteTenantForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

type UnitSummary = Schema<"LandlordUnitSummary">;
type InviteRequest = Schema<"LandlordCreateTenantInviteRequest">;

const VACANT_UNITS_FILTER = { occupancy: "VACANT" } as const;
const AGREEMENT_FILE_KINDS: readonly AcceptedFileKind[] = ["pdf"];

/** What the banner above the button says after a refused send. */
type SendProblem =
  | { kind: "unitOccupied" }
  | { kind: "inviteWaiting" }
  | { kind: "stillUploading" }
  | { kind: "uploadFailed" }
  | { kind: "general"; error: AppError };

/**
 * Invites a tenant to a vacant unit with the tenancy terms. The unit's
 * listing pre-fills the terms; a caretaker may not change them. The send
 * carries an idempotency key that stays the same for retries of the same
 * form, so a double tap or a retry after a timeout sends one invite.
 */
export function InviteTenantScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"InviteTenant">();
  const destinations = useLandlordDestinations();
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const landlordContext = useLandlordContext();
  const signedInUser = useSessionStore((session) => session.user);
  const canEditTerms = useCan("tenant.invite.editTerms");
  const canManageProperties = useCan("property.manage");
  const requestedUnitId = route.params?.unitId;

  const unitsQuery = useUnitList(VACANT_UNITS_FILTER);
  const createInvite = useCreateTenantInvite();
  const { keyFor, renewKey } = useSubmissionKey();
  const agreementUpload = useFileUploads({
    purpose: "AGREEMENT",
    acceptedKinds: AGREEMENT_FILE_KINDS,
    maximumCount: 1,
  });
  const [isUnitSheetOpen, setIsUnitSheetOpen] = useState(false);
  const [sendProblem, setSendProblem] = useState<SendProblem | null>(null);
  /** Once edited by hand, a date no longer follows the start date. */
  const isEndDateEdited = useRef(false);
  const isFirstPaymentEdited = useRef(false);

  const { control, handleSubmit, formState, getValues, setValue, setError } =
    useForm<InviteTenantFormValues>({
      resolver: zodResolver(inviteTenantFormSchema),
      mode: "onTouched",
      defaultValues: INVITE_TENANT_DEFAULT_VALUES,
    });
  const unitId = useWatch({ control, name: "unitId" });
  const startsOn = useWatch({ control, name: "startsOn" });
  const rentAmount = useWatch({ control, name: "rentAmount" });
  const frequency = useWatch({ control, name: "frequency" });
  const paymentPlan = useWatch({ control, name: "paymentPlan" });
  const firstPaymentDue = useWatch({ control, name: "firstPaymentDue" });

  // A caretaker cannot set terms, so only units that have them are offered.
  const units = useMemo(
    () =>
      (unitsQuery.data ?? []).filter(
        (unit) => canEditTerms || Boolean(unit.listing),
      ),
    [unitsQuery.data, canEditTerms],
  );
  const selectedUnit = units.find((unit) => unit.unitId === unitId);
  // The unit list does not say whether the estate has rules or sets the
  // service charge; the unit's detail does. Until it is read, the rules
  // toggle is not offered and the service charge stays editable.
  const selectedUnitDetail = useUnitDetail(selectedUnit?.unitId ?? null).data;
  const doesEstateHaveRules = selectedUnitDetail?.estateHasRules === true;
  const isServiceChargeLocked =
    selectedUnitDetail?.serviceChargeLocked === true;
  // The unit list carries the fees, the instalment rule and the bedrooms.
  const unitTerms = useMemo(
    () => inviteUnitTerms(selectedUnit?.listing),
    [selectedUnit?.listing],
  );
  const areInstalmentsAvailable =
    canEditTerms && canPayInInstalments(unitTerms, frequency);

  const applyUnitTerms = useCallback(
    (termsToApply: ReturnType<typeof inviteUnitTerms>) => {
      if (termsToApply === null) {
        return;
      }
      const termFields = termFieldsFromUnit(termsToApply);
      setValue("rentAmount", termFields.rentAmount, { shouldValidate: true });
      setValue("frequency", termFields.frequency);
      setValue("depositAmount", termFields.depositAmount);
      setValue("serviceChargeAmount", termFields.serviceChargeAmount);
      setValue("agencyLegalFeeAmount", termFields.agencyLegalFeeAmount);
      const chosenStart = getValues("startsOn");
      if (chosenStart !== "" && !isEndDateEdited.current) {
        setValue("endsOn", periodEndDayKey(chosenStart, termFields.frequency), {
          shouldValidate: true,
        });
      }
    },
    [getValues, setValue],
  );

  function selectUnit(unit: UnitSummary) {
    setSendProblem(null);
    setValue("unitId", unit.unitId, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("paymentPlan", "FULL");
    applyUnitTerms(inviteUnitTerms(unit.listing));
  }

  // The unit named by the route is chosen once the list has loaded.
  const hasPreselectedUnit = useRef(false);
  useEffect(() => {
    if (hasPreselectedUnit.current || requestedUnitId === undefined) {
      return;
    }
    const requestedUnit = units.find((unit) => unit.unitId === requestedUnitId);
    if (requestedUnit) {
      hasPreselectedUnit.current = true;
      setValue("unitId", requestedUnit.unitId, { shouldValidate: true });
      applyUnitTerms(inviteUnitTerms(requestedUnit.listing));
    }
  }, [units, requestedUnitId, setValue, applyUnitTerms]);

  // Where the estate's band sets the service charge, the locked field
  // shows the band's amount.
  const estateServiceChargeKobo = isServiceChargeLocked
    ? selectedUnitDetail?.estateServiceChargeKobo
    : undefined;
  useEffect(() => {
    if (estateServiceChargeKobo !== undefined) {
      setValue("serviceChargeAmount", amountFieldText(estateServiceChargeKobo));
    }
  }, [estateServiceChargeKobo, setValue]);

  // Instalments switched off by the unit or the frequency: back to full.
  useEffect(() => {
    if (!areInstalmentsAvailable && getValues("paymentPlan") !== "FULL") {
      setValue("paymentPlan", "FULL");
    }
  }, [areInstalmentsAvailable, getValues, setValue]);

  function followStartDate(
    chosenStart: string,
    chosenFrequency: InviteRentFrequency,
  ) {
    if (chosenStart === "") {
      return;
    }
    if (!isEndDateEdited.current) {
      setValue("endsOn", periodEndDayKey(chosenStart, chosenFrequency), {
        shouldValidate: true,
      });
    }
    if (!isFirstPaymentEdited.current) {
      setValue("firstPaymentDue", chosenStart, { shouldValidate: true });
    }
  }

  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    formState.isDirty,
  );
  const openFallback = useCallback(() => {
    if (selectedUnit?.propertyId) {
      destinations.openPropertyDetail({ propertyId: selectedUnit.propertyId });
    } else {
      destinations.openProperties();
    }
  }, [destinations, selectedUnit]);
  const goBack = useBackWithFallback(openFallback);

  function send(invite: InviteRequest, isRetryWithNewKey = false) {
    setSendProblem(null);
    createInvite.mutate(
      { invite, idempotencyKey: keyFor(invite) },
      {
        onSuccess(createdInvite) {
          renewKey();
          allowLeaving();
          navigation.replace("TenantInvited", {
            firstName: invite.firstName,
            unitName: selectedUnit?.displayName ?? "",
            propertyId: selectedUnit?.propertyId ?? undefined,
            propertyName: selectedUnit?.propertyName ?? undefined,
            inviteCode: createdInvite.invite.code,
            expiresAt: createdInvite.invite.expiresAt,
          });
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          switch (error.code) {
            case "IDEMPOTENCY_KEY_REUSED":
              // The key belongs to an older form: a new one, tried once.
              renewKey();
              if (isRetryWithNewKey) {
                setSendProblem({ kind: "general", error });
              } else {
                send(invite, true);
              }
              return;
            case "UNIT_OCCUPIED":
              setSendProblem({ kind: "unitOccupied" });
              void unitsQuery.refetch();
              return;
            case "INVITE_ALREADY_WAITING":
              setSendProblem({ kind: "inviteWaiting" });
              return;
            case "CARETAKER_TERMS_FIXED":
              applyUnitTerms(unitTerms);
              setValue("paymentPlan", "FULL");
              showToast(copy.s119.termsReset);
              return;
            case "VALIDATION_FAILED": {
              let hasFieldIssue = false;
              for (const [requestField, formField] of Object.entries(
                INVITE_REQUEST_FIELDS,
              )) {
                const issue = error.fieldIssue(requestField);
                if (issue !== undefined) {
                  hasFieldIssue = true;
                  setError(formField, {
                    type: "server",
                    message:
                      error.fieldMessage(requestField) ??
                      copy.s119.fieldInvalid,
                  });
                }
              }
              if (!hasFieldIssue) {
                setSendProblem({ kind: "general", error });
              }
              return;
            }
            default:
              setSendProblem({ kind: "general", error });
          }
        },
      },
    );
  }

  const submit = handleSubmit((formValues) => {
    if (agreementUpload.isUploading) {
      setSendProblem({ kind: "stillUploading" });
      return;
    }
    if (agreementUpload.hasFailedFile) {
      setSendProblem({ kind: "uploadFailed" });
      return;
    }
    const invite = buildInviteRequest(
      // An estate with no rules has nothing to share (the toggle is hidden).
      doesEstateHaveRules
        ? formValues
        : { ...formValues, shareEstateRules: false },
      unitTerms,
      agreementUpload.readyFileIds[0],
    );
    if (invite !== null) {
      send(invite);
    }
  }, announceFirstInvalidField);

  const isSending = createInvite.isPending;
  const areTermsLocked = !canEditTerms || isSending;
  const rentKobo = parseNairaInput(rentAmount);
  const scheduleSentence =
    paymentPlan === "INSTALMENTS"
      ? instalmentScheduleSentence(
          instalmentSchedule(
            rentKobo,
            firstPaymentDue,
            unitTerms?.instalmentCount ?? 2,
          ),
        )
      : null;
  const landlordName =
    landlordContext?.role === "CARETAKER"
      ? landlordContext.landlordName
      : signedInUser
        ? `${signedInUser.firstName} ${signedInUser.lastName}`
        : "";
  const agreementFile = agreementUpload.files[0];
  const errors = formState.errors;

  function sendProblemMessage(problem: SendProblem): string {
    switch (problem.kind) {
      case "unitOccupied":
        return copy.s119.unitOccupied;
      case "inviteWaiting":
        return copy.s119.inviteAlreadyWaiting;
      case "stillUploading":
        return copy.uploads.stillUploading;
      case "uploadFailed":
        return copy.uploads.failed;
      case "general":
        return problem.error.isNetworkError
          ? copy.states.offlineWrite
          : generalErrorMessage(problem.error);
    }
  }

  const header = (
    <HeaderBar
      title={copy.s119.title}
      backAccessibilityLabel={copy.common.back}
      onBackPress={goBack}
    />
  );

  if (unitsQuery.data === undefined) {
    return (
      <Screen>
        {header}
        {unitsQuery.isError ? (
          <LoadFailedState
            error={unitsQuery.error}
            onRetryPress={() => void unitsQuery.refetch()}
            isRetrying={unitsQuery.isFetching}
          />
        ) : (
          <View style={styles.content}>
            <SkeletonGroup accessibilityLabel={copy.s119.loadingUnits}>
              <SkeletonBlock height={72} shape="card" />
              <SkeletonKeyValueCard rowCount={4} />
              <SkeletonKeyValueCard rowCount={5} />
            </SkeletonGroup>
          </View>
        )}
      </Screen>
    );
  }

  if (units.length === 0) {
    return (
      <Screen>
        {header}
        <EmptyState
          icon="building"
          title={
            canEditTerms
              ? copy.s119.noVacantUnits
              : copy.s119.noVacantUnitsWithTerms
          }
          action={
            canManageProperties
              ? {
                  label: copy.s119.addUnit,
                  onPress: () => destinations.openAddUnit({}),
                }
              : undefined
          }
        />
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s119.send}
            disabled={isOffline}
            isLoading={isSending}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      {header}
      <View style={styles.content}>
        <PickerField
          label={copy.s119.unitLabel}
          isRequired
          value={
            selectedUnit
              ? copy.s119.unitValue(
                  selectedUnit.displayName,
                  selectedUnit.propertyName ?? "",
                )
              : undefined
          }
          placeholder={copy.s119.unitPlaceholder}
          detail={
            selectedUnit ? inviteUnitSummaryLine(selectedUnit) : undefined
          }
          isDisabled={isSending}
          error={errors.unitId?.message}
          onPress={() => setIsUnitSheetOpen(true)}
        />

        <SectionHeading title={copy.s119.tenantSection} variant="form" />
        <View style={styles.columns}>
          <View style={styles.column}>
            <Controller
              control={control}
              name="firstName"
              render={({ field }) => (
                <TextField
                  label={copy.s119.firstNameLabel}
                  isRequired
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  autoCapitalize="words"
                  autoComplete="off"
                  error={errors.firstName?.message}
                />
              )}
            />
          </View>
          <View style={styles.column}>
            <Controller
              control={control}
              name="lastName"
              render={({ field }) => (
                <TextField
                  label={copy.s119.lastNameLabel}
                  isRequired
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  autoCapitalize="words"
                  autoComplete="off"
                  error={errors.lastName?.message}
                />
              )}
            />
          </View>
        </View>
        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <PhoneField
              label={copy.s119.phoneLabel}
              isRequired
              value={field.value}
              onChangeValue={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSending}
              helperText={copy.s119.phoneHint}
              error={errors.phone?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <TextField
              label={copy.s119.emailLabel}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSending}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect={false}
              error={errors.email?.message}
            />
          )}
        />

        <SectionHeading title={copy.s119.tenancySection} variant="form" />
        <View style={styles.columns}>
          <View style={styles.column}>
            <Controller
              control={control}
              name="startsOn"
              render={({ field }) => (
                <DateField
                  label={copy.s119.startDateLabel}
                  isRequired
                  value={field.value === "" ? null : field.value}
                  onChangeValue={(dayKey) => {
                    field.onChange(dayKey);
                    followStartDate(dayKey, getValues("frequency"));
                  }}
                  placeholder={copy.s119.datePlaceholder}
                  isDisabled={isSending}
                  error={errors.startsOn?.message}
                  previousMonthAccessibilityLabel={
                    copy.datePicker.previousMonth
                  }
                  nextMonthAccessibilityLabel={copy.datePicker.nextMonth}
                />
              )}
            />
          </View>
          <View style={styles.column}>
            <Controller
              control={control}
              name="endsOn"
              render={({ field }) => (
                <DateField
                  label={copy.s119.endDateLabel}
                  isRequired
                  value={field.value === "" ? null : field.value}
                  onChangeValue={(dayKey) => {
                    isEndDateEdited.current = true;
                    field.onChange(dayKey);
                  }}
                  placeholder={copy.s119.datePlaceholder}
                  minimumDayKey={
                    startsOn === "" ? undefined : addDaysToDayKey(startsOn, 1)
                  }
                  isDisabled={isSending}
                  helperText={copy.s119.endDateHint}
                  error={errors.endsOn?.message}
                  previousMonthAccessibilityLabel={
                    copy.datePicker.previousMonth
                  }
                  nextMonthAccessibilityLabel={copy.datePicker.nextMonth}
                />
              )}
            />
          </View>
        </View>
        <Controller
          control={control}
          name="rentAmount"
          render={({ field }) => (
            <MoneyField
              label={copy.s119.rentLabel}
              isRequired
              value={field.value}
              onChangeValue={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSending}
              isLocked={!canEditTerms}
              error={errors.rentAmount?.message}
            />
          )}
        />
        <View style={styles.labelled}>
          <RequiredLabel text={copy.s119.frequencyLabel} />
          <Controller
            control={control}
            name="frequency"
            render={({ field }) => (
              <SegmentedControl<InviteRentFrequency>
                accessibilityLabel={copy.s119.frequencyLabel}
                options={INVITE_FREQUENCY_OPTIONS}
                value={field.value}
                isDisabled={areTermsLocked}
                onChangeValue={(chosenFrequency) => {
                  field.onChange(chosenFrequency);
                  followStartDate(getValues("startsOn"), chosenFrequency);
                }}
              />
            )}
          />
        </View>
        <View style={styles.labelled}>
          <RequiredLabel text={copy.s119.paymentPlanLabel} />
          <Controller
            control={control}
            name="paymentPlan"
            render={({ field }) => (
              <SegmentedControl<InvitePaymentPlan>
                accessibilityLabel={copy.s119.paymentPlanLabel}
                options={INVITE_PAYMENT_PLAN_OPTIONS}
                value={field.value}
                isDisabled={areTermsLocked || !areInstalmentsAvailable}
                onChangeValue={field.onChange}
              />
            )}
          />
          {canEditTerms && !areInstalmentsAvailable ? (
            <AppText variant="label" tone="secondary">
              {copy.s119.instalmentsOff}
            </AppText>
          ) : null}
        </View>
        {scheduleSentence ? (
          <Banner tone="check" icon="info" announce="status">
            {scheduleSentence}
          </Banner>
        ) : null}
        <Controller
          control={control}
          name="firstPaymentDue"
          render={({ field }) => (
            <DateField
              label={copy.s119.firstPaymentDueLabel}
              isRequired
              value={field.value === "" ? null : field.value}
              onChangeValue={(dayKey) => {
                isFirstPaymentEdited.current = true;
                field.onChange(dayKey);
              }}
              placeholder={copy.s119.datePlaceholder}
              minimumDayKey={startsOn === "" ? todayDayKey() : startsOn}
              isDisabled={isSending}
              error={errors.firstPaymentDue?.message}
              previousMonthAccessibilityLabel={copy.datePicker.previousMonth}
              nextMonthAccessibilityLabel={copy.datePicker.nextMonth}
            />
          )}
        />

        <SectionHeading title={copy.s119.chargesSection} variant="form" />
        <View style={styles.columns}>
          <View style={styles.column}>
            <Controller
              control={control}
              name="depositAmount"
              render={({ field }) => (
                <MoneyField
                  label={copy.s119.depositLabel}
                  value={field.value}
                  onChangeValue={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  isLocked={!canEditTerms}
                  error={errors.depositAmount?.message}
                />
              )}
            />
          </View>
          <View style={styles.column}>
            <Controller
              control={control}
              name="serviceChargeAmount"
              render={({ field }) => (
                <MoneyField
                  label={copy.s119.serviceChargeLabel}
                  suffix={copy.s119.serviceChargeSuffix}
                  value={field.value}
                  onChangeValue={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  // Read-only where the estate's band sets the service
                  // charge.
                  isLocked={!canEditTerms || isServiceChargeLocked}
                  error={errors.serviceChargeAmount?.message}
                />
              )}
            />
          </View>
        </View>
        <Controller
          control={control}
          name="agencyLegalFeeAmount"
          render={({ field }) => (
            <MoneyField
              label={copy.s119.agencyLegalFeeLabel}
              value={field.value}
              onChangeValue={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSending}
              isLocked={!canEditTerms}
              error={errors.agencyLegalFeeAmount?.message}
            />
          )}
        />
        {canEditTerms ? null : (
          <Footnote icon="lock">{copy.s119.termsSetByLandlord}</Footnote>
        )}

        <SectionHeading title={copy.s119.documentsSection} variant="form" />
        <View style={styles.labelled}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.s119.agreementLabel}
          </AppText>
          {agreementFile ? (
            <UploadedFileRow
              file={agreementFile}
              note={copy.s119.agreementNote}
              isPdfOnly
              onRetryPress={() =>
                agreementUpload.retryFile(agreementFile.localId)
              }
              onRemovePress={() => {
                setSendProblem(null);
                agreementUpload.removeFile(agreementFile.localId);
              }}
            />
          ) : (
            <FileUploadZone
              uploads={agreementUpload}
              title={copy.s119.addAgreement}
              detail={copy.s119.addAgreementDetail}
              icon="document"
              isDisabled={isSending}
            />
          )}
          {agreementUpload.pickFailure ? (
            <AppText
              variant="label"
              weight="medium"
              tone="deny"
              accessibilityLiveRegion="polite"
            >
              {uploadFailureMessage(agreementUpload.pickFailure, true)}
            </AppText>
          ) : null}
        </View>
        <Card isPadded={false} style={styles.toggles}>
          {/* Hidden when the estate has published no rules. */}
          {doesEstateHaveRules ? (
            <Controller
              control={control}
              name="shareEstateRules"
              render={({ field }) => (
                <ToggleRow
                  title={copy.s119.shareRulesTitle}
                  detail={
                    selectedUnitDetail?.estateRulesTitle ??
                    (landlordContext
                      ? copy.s119.shareRulesDetail(landlordContext.estateName)
                      : undefined)
                  }
                  isOn={field.value}
                  onChangeOn={field.onChange}
                  isDisabled={isSending}
                />
              )}
            />
          ) : null}
          <Controller
            control={control}
            name="alreadyPaidCurrentPeriod"
            render={({ field }) => (
              <ToggleRow
                title={copy.s119.alreadyPaidTitle}
                detail={copy.s119.alreadyPaidDetail}
                isOn={field.value}
                onChangeOn={field.onChange}
                isDisabled={isSending}
              />
            )}
          />
        </Card>

        <View style={styles.labelled}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.s119.previewEyebrow}
          </AppText>
          <MessageBubble>
            {copy.s119.previewLead(landlordName)}
            <MessageBubbleStrong>
              {selectedUnit
                ? copy.s119.previewUnit(
                    // The message names the unit as the estate does (the
                    // name the gate knows), not the landlord's own name
                    // for it, and so does the tenant's app afterwards.
                    selectedUnit.label,
                    selectedUnit.propertyName ?? "",
                  )
                : copy.s119.previewUnitPending}
            </MessageBubbleStrong>
            {rentKobo !== null && rentKobo > 0 && startsOn !== ""
              ? copy.s119.previewRent(
                  formatRent(rentKobo, frequency, "tight"),
                  formatDate(startsOn),
                )
              : copy.s119.previewNoTerms}
          </MessageBubble>
        </View>
        <Footnote icon="info">{copy.s119.expiryNote}</Footnote>

        {sendProblem ? (
          <Banner tone="deny" announce="alert">
            {sendProblemMessage(sendProblem)}
            {sendProblem.kind === "inviteWaiting" ? (
              <>
                {" "}
                <AppText
                  variant="bodySmall"
                  weight="bold"
                  tone="deny"
                  accessibilityRole="link"
                  onPress={() => destinations.openTenantInvites("WAITING")}
                  style={styles.inlineLink}
                >
                  {copy.s119.seeInvites}
                </AppText>
              </>
            ) : null}
          </Banner>
        ) : null}
      </View>
      <InviteTenantUnitPickerSheet
        isOpen={isUnitSheetOpen}
        onClose={() => setIsUnitSheetOpen(false)}
        units={units}
        selectedUnitId={unitId}
        onSelect={selectUnit}
      />
      {unsavedChangesPrompt}
    </Screen>
  );
}

/** A field label with the red asterisk, for controls that have no label of their own. */
function RequiredLabel({ text }: { text: string }) {
  return (
    <AppText variant="label" weight="semiBold" tone="label">
      {text}
      <AppText variant="label" tone="deny">
        {" *"}
      </AppText>
    </AppText>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 8, paddingBottom: 16 },
  footer: { gap: 8 },
  columns: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  column: { flex: 1 },
  labelled: { gap: 8 },
  toggles: { paddingHorizontal: 16 },
  inlineLink: { textDecorationLine: "underline" },
});
