// 122 · Propose new terms (ProposeTerms.dc.html)
import type { AppError, Schema } from "@gatepass/api-client";
import {
  firstNameOf,
  formatDate,
  formatPercentChange,
  formatRent,
  parseNairaInput,
  periodEndDayKey,
  todayDayKey,
} from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  DateField,
  EmptyState,
  HeaderBar,
  KeyValueCard,
  MoneyField,
  Screen,
  SectionHeading,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  TextArea,
  TextLink,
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
import { useCreateProposal } from "../hooks/useTenancyMutations";
import { useTenancy } from "../hooks/useTenancyQueries";
import {
  PROPOSAL_FREQUENCY_OPTIONS,
  PROPOSAL_NOTE_MAXIMUM_LENGTH,
  type ProposeTermsFormValues,
  defaultReplyByDayKey,
  proposalRequestFromForm,
  proposeTermsDefaultValues,
  proposeTermsFormSchema,
  refusedProposalFields,
} from "../model/proposeTermsForm";
import { analytics } from "../../../shared/analytics/analytics";
import { percentChangeBucket } from "../model/proposeTermsForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

/**
 * New terms for a sitting tenant: rent, frequency, period, charges, a note
 * and a reply date. Nothing changes until the tenant accepts. Opened from
 * 118, also to answer a counter-proposal (`parentProposalId`). Landlord only.
 */
export function ProposeTermsScreen() {
  const route = useLandlordRoute<"ProposeTerms">();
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
      <ProposeTermsForm
        // A refetched tenancy with new terms starts the form again.
        key={`${tenancyQuery.data.id}-${tenancyQuery.data.terms.versionNo}`}
        tenancy={tenancyQuery.data}
        parentProposalId={route.params?.parentProposalId}
      />
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={copy.s122.title}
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
        <SkeletonGroup accessibilityLabel={copy.s122.loading}>
          <SkeletonBlock height={40} />
          <SkeletonKeyValueCard rowCount={3} />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={54} shape="card" />
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface ProposeTermsFormProps {
  tenancy: Schema<"LandlordTenancy">;
  parentProposalId: string | undefined;
}

function ProposeTermsForm({
  tenancy,
  parentProposalId,
}: ProposeTermsFormProps) {
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const createProposal = useCreateProposal();
  const isOffline = useWritesDisabledOffline();
  const [sendError, setSendError] = useState<AppError | null>(null);

  const { control, handleSubmit, formState, setValue, setError, getValues } =
    useForm<ProposeTermsFormValues>({
      resolver: zodResolver(proposeTermsFormSchema),
      mode: "onTouched",
      defaultValues: proposeTermsDefaultValues(tenancy, parentProposalId),
    });
  const enteredRent = useWatch({ control, name: "rent" });
  const periodStart = useWatch({ control, name: "periodStart" });

  const isSending = createProposal.isPending;
  // Read while rendering, so the form keeps this flag up to date.
  const hasChosenReplyBy = formState.dirtyFields.replyBy === true;
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    formState.isDirty && !isSending,
  );
  const goBack = useBackWithFallback(() =>
    destinations.openUnitDetail(tenancy.unitId),
  );

  const firstName = firstNameOf(tenancy.tenant.name);
  const currentTerms = tenancy.terms;
  const todayKey = todayDayKey();
  const isActive = tenancy.status === "ACTIVE";
  // Their own open proposal blocks a second one; a counter-proposal is answered here.
  const hasOwnProposalWaiting =
    (tenancy.openProposal?.status === "OPEN" &&
      tenancy.openProposal.proposedBy === "LANDLORD") ||
    sendError?.code === "PROPOSAL_ALREADY_OPEN";

  const newRentKobo = parseNairaInput(enteredRent);
  const rentChangeText =
    newRentKobo === null || newRentKobo <= 0
      ? undefined
      : newRentKobo === currentTerms.rentKobo
        ? copy.s122.sameAsCurrentRent
        : copy.s122.changeOnCurrentRent(
            formatPercentChange(newRentKobo, currentTerms.rentKobo) ?? "",
          );

  /** A new start or frequency moves the end to one period later, and the reply date with it. */
  function followPeriod(
    nextStart: string | null,
    frequency: ProposeTermsFormValues["frequency"],
    shouldMoveReplyBy: boolean,
  ) {
    if (nextStart === null) {
      return;
    }
    setValue("periodEnd", periodEndDayKey(nextStart, frequency), {
      shouldDirty: true,
      shouldValidate: true,
    });
    // The offered reply date follows the start until the landlord picks one.
    if (shouldMoveReplyBy && !hasChosenReplyBy) {
      setValue("replyBy", defaultReplyByDayKey(nextStart));
    }
  }

  const submit = handleSubmit((formValues) => {
    const proposal = proposalRequestFromForm(formValues, parentProposalId);
    if (proposal === null) {
      return;
    }
    setSendError(null);
    createProposal.mutate(
      { tenancyId: tenancy.id, proposal },
      {
        onSuccess(createdProposal) {
          analytics.track("lnd_terms_proposed", {
            pct_change_bucket: percentChangeBucket(
              proposal.rentKobo,
              currentTerms.rentKobo,
            ),
          });
          allowLeaving();
          navigation.replace("TermsSent", {
            firstName,
            unitId: tenancy.unitId,
            unitName: tenancy.unitLabel,
            rentKobo: createdProposal.proposed.rentKobo,
            frequency: createdProposal.proposed.frequency,
            periodStart: createdProposal.proposed.periodStart,
            replyBy: createdProposal.replyBy,
          });
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          const refusedFields = refusedProposalFields(error);
          if (refusedFields.length > 0) {
            for (const refusedField of refusedFields) {
              setError(refusedField.field, {
                message: refusedField.message ?? copy.s122.fieldRefused,
              });
            }
            return;
          }
          setSendError(error);
        },
      },
    );
  }, announceFirstInvalidField);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={
              firstName ? copy.s122.send(firstName) : copy.s122.sendWithoutName
            }
            disabled={!isActive || hasOwnProposalWaiting || isOffline}
            isLoading={isSending}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s122.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <View style={styles.content}>
        <AppText tone="secondary">{copy.s122.intro}</AppText>
        <KeyValueCard
          rows={[
            {
              label: copy.s122.tenant,
              value: copy.s122.tenantAndUnit(
                tenancy.tenant.name,
                tenancy.unitLabel,
              ),
            },
            {
              label: copy.s122.currentRent,
              value: formatRent(currentTerms.rentKobo, currentTerms.frequency),
              isNumeric: true,
            },
            {
              label: copy.s122.currentPeriod,
              value: copy.s122.period(
                formatDate(currentTerms.periodStart),
                formatDate(currentTerms.periodEnd),
              ),
            },
          ]}
        />
        {!isActive ? (
          <EmptyState icon="info" title={copy.s122.notActive} />
        ) : (
          <>
            {hasOwnProposalWaiting ? (
              <View>
                <Banner
                  tone="check"
                  icon="info"
                  announce="alert"
                  message={copy.s122.alreadyOpen(firstName)}
                />
                <TextLink
                  label={copy.s122.view}
                  align="left"
                  onPress={goBack}
                />
              </View>
            ) : null}
            <SectionHeading title={copy.s122.newTerms} variant="form" />
            <Controller
              control={control}
              name="rent"
              render={({ field, fieldState }) => (
                <MoneyField
                  label={copy.s122.newRent}
                  isRequired
                  value={field.value}
                  onChangeValue={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  error={fieldState.error?.message}
                  helperText={rentChangeText}
                />
              )}
            />
            <View style={styles.labelled}>
              <AppText variant="label" weight="semiBold" tone="label">
                {copy.s122.rentIsPaid}
                <AppText variant="label" tone="deny">
                  {" *"}
                </AppText>
              </AppText>
              <Controller
                control={control}
                name="frequency"
                render={({ field }) => (
                  <SegmentedControl
                    accessibilityLabel={copy.s122.rentIsPaid}
                    options={PROPOSAL_FREQUENCY_OPTIONS}
                    value={field.value}
                    isDisabled={isSending}
                    onChangeValue={(frequency) => {
                      field.onChange(frequency);
                      followPeriod(getValues("periodStart"), frequency, false);
                    }}
                  />
                )}
              />
            </View>
            <View style={styles.dates}>
              <View style={styles.date}>
                <Controller
                  control={control}
                  name="periodStart"
                  render={({ field, fieldState }) => (
                    <DateField
                      label={copy.s122.starts}
                      isRequired
                      value={field.value}
                      minimumDayKey={todayKey}
                      isDisabled={isSending}
                      error={fieldState.error?.message}
                      previousMonthAccessibilityLabel={
                        copy.datePicker.previousMonth
                      }
                      nextMonthAccessibilityLabel={copy.datePicker.nextMonth}
                      onChangeValue={(dayKey) => {
                        field.onChange(dayKey);
                        followPeriod(dayKey, getValues("frequency"), true);
                      }}
                    />
                  )}
                />
              </View>
              <View style={styles.date}>
                <Controller
                  control={control}
                  name="periodEnd"
                  render={({ field, fieldState }) => (
                    <DateField
                      label={copy.s122.ends}
                      isRequired
                      value={field.value}
                      minimumDayKey={periodStart ?? todayKey}
                      isDisabled={isSending}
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
            <Controller
              control={control}
              name="serviceCharge"
              render={({ field, fieldState }) => (
                <MoneyField
                  label={copy.s122.serviceCharge}
                  suffix={copy.s122.serviceChargeSuffix}
                  value={field.value}
                  onChangeValue={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="deposit"
              render={({ field, fieldState }) => (
                <MoneyField
                  label={copy.s122.cautionDeposit}
                  value={field.value}
                  onChangeValue={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="note"
              render={({ field, fieldState }) => (
                <TextArea
                  label={copy.s122.note}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  maximumLength={PROPOSAL_NOTE_MAXIMUM_LENGTH}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="replyBy"
              render={({ field, fieldState }) => (
                <DateField
                  label={copy.s122.replyBy}
                  isRequired
                  value={field.value}
                  minimumDayKey={todayKey}
                  isDisabled={isSending}
                  error={fieldState.error?.message}
                  helperText={copy.s122.replyByHint}
                  previousMonthAccessibilityLabel={
                    copy.datePicker.previousMonth
                  }
                  nextMonthAccessibilityLabel={copy.datePicker.nextMonth}
                  onChangeValue={(dayKey) =>
                    setValue("replyBy", dayKey, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                  }
                />
              )}
            />
            {sendError && sendError.code !== "PROPOSAL_ALREADY_OPEN" ? (
              <Banner
                tone="deny"
                announce="alert"
                message={
                  sendError.isNetworkError
                    ? copy.states.offlineWrite
                    : generalErrorMessage(sendError)
                }
              />
            ) : null}
          </>
        )}
      </View>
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
});
