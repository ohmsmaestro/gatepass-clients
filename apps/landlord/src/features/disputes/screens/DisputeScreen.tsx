// 131 · Payment dispute (LandlordDispute.dc.html)
import { firstNameOf, formatNaira } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  Footnote,
  HeaderBar,
  KeyValueCard,
  MoneyField,
  Screen,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  StatusPill,
  TextArea,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { useCan } from "../../../shared/access/can";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { FileUploadZone } from "../../../shared/uploads/FileUploadZone";
import {
  UploadedFileRow,
  uploadFailureMessage,
} from "../../../shared/uploads/UploadedFileRow";
import { useFileUploads } from "../../../shared/uploads/useFileUploads";
import { DisputeEvidenceList } from "../components/DisputeEvidenceList";
import { DisputeRecord } from "../components/DisputeRecord";
import { useRespondToDispute } from "../hooks/useDisputeMutations";
import { useAnsweredDispute, useDispute } from "../hooks/useDisputeQueries";
import {
  DISPUTE_EVIDENCE_LIMIT,
  DISPUTE_NOTE_MAXIMUM_LENGTH,
  DISPUTE_RESPONSE_OPTIONS,
  type DisputeResponse,
  type DisputeResponseFormValues,
  disputeResponseDefaultValues,
  disputeResponseFormSchemaFor,
  disputeResponseRequest,
  isRefundedWhole,
  refusedDisputeResponseFields,
} from "../model/disputeResponseForm";
import {
  DISPUTE_RESPONSE_DAYS,
  type DisputeDetail,
  captionedEvidence,
  disputeHeaderPill,
  disputeNoteLabel,
  disputeOutcome,
  isAwaitingLandlord,
} from "../model/disputeView";
import { analytics } from "../../../shared/analytics/analytics";
import { useTrackWhen } from "../../../shared/analytics/analytics";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

const EVIDENCE_KINDS = ["image", "pdf"] as const;
const LANDLORD_EVIDENCE = ["LANDLORD"] as const;

/**
 * A tenant contests a recorded payment: both versions of the record, their
 * statement and evidence. While the dispute waits for the landlord, the
 * form below answers it ("Correct my record" or "I disagree") and "Send
 * response" replaces the screen with 132; afterwards the screen is
 * read-only with the outcome. Back returns to where it was opened from
 * (the inbox, 136, when it was opened by a push). Landlord only.
 */
export function DisputeScreen() {
  const route = useLandlordRoute<"Dispute">();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openNotifications);
  const canRespond = useCan("dispute.respond");
  // Optional chaining: in design preview the route can be opened bare.
  const disputeId = route.params?.disputeId ?? null;
  const disputeQuery = useDispute(disputeId);
  const dispute = disputeQuery.data;
  useTrackWhen(dispute !== undefined, () =>
    analytics.track("lnd_dispute_viewed", {
      days_left: Math.max(0, dispute?.daysLeft ?? 0),
    }),
  );

  if (dispute !== undefined) {
    const stateProps = {
      dispute,
      refreshError: disputeQuery.error,
      disputeUpdatedAt: disputeQuery.dataUpdatedAt,
      onRefresh: () => disputeQuery.refetch(),
    };
    return isAwaitingLandlord(dispute) && canRespond ? (
      <DisputeResponseForm {...stateProps} />
    ) : (
      <DisputeReadOnly {...stateProps} />
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={copy.s131.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      {disputeQuery.isError ? (
        <LoadFailedState
          error={disputeQuery.error}
          onRetryPress={() => void disputeQuery.refetch()}
          isRetrying={disputeQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.s131.loading}>
          <SkeletonBlock height={44} shape="card" />
          <SkeletonBlock height={200} shape="card" />
          <SkeletonBlock height={48} shape="card" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonKeyValueCard rowCount={2} />
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface DisputeStateProps {
  dispute: DisputeDetail;
  /** The error of the last refresh, shown above the saved dispute. */
  refreshError: unknown;
  disputeUpdatedAt: number;
  onRefresh: () => Promise<unknown>;
}

interface DisputeFrameProps extends DisputeStateProps {
  footer?: ReactNode;
  children: ReactNode;
}

/** The header with the status pill, pull to refresh and the stale-data line. */
function DisputeFrame({
  dispute,
  refreshError,
  disputeUpdatedAt,
  onRefresh,
  footer,
  children,
}: DisputeFrameProps) {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openNotifications);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const headerPill = disputeHeaderPill(dispute);

  function refresh() {
    setIsRefreshing(true);
    void onRefresh().finally(() => setIsRefreshing(false));
  }

  return (
    <Screen
      isScrollable={false}
      contentStyle={fixedHeaderScreenStyle}
      footer={footer}
    >
      <HeaderBar
        title={copy.s131.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
        rightSlot={
          <StatusPill tone={headerPill.tone} label={headerPill.label} />
        }
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        <StaleDataBanner
          error={refreshError}
          dataUpdatedAt={disputeUpdatedAt}
          onRetryPress={() => void onRefresh()}
        />
        {children}
      </ScrollView>
    </Screen>
  );
}

/**
 * 131 once the dispute no longer waits for the landlord, or for a role
 * that may not answer: the record, the banner of the outcome and, when
 * this phone sent the response, the response as sent.
 */
function DisputeReadOnly(stateProps: DisputeStateProps) {
  const { dispute } = stateProps;
  const answeredDispute = useAnsweredDispute(dispute.id);
  const isAwaiting = isAwaitingLandlord(dispute);
  const outcome = disputeOutcome(dispute, answeredDispute);
  const landlordEvidence = captionedEvidence(dispute, LANDLORD_EVIDENCE);

  return (
    <DisputeFrame {...stateProps}>
      {isAwaiting ? null : (
        <Banner
          tone={outcome.banner.tone}
          icon="info"
          announce="status"
          message={outcome.banner.message}
        />
      )}
      <DisputeRecord dispute={dispute} />
      {!isAwaiting && outcome.rows.length > 0 ? (
        <KeyValueCard rows={outcome.rows} />
      ) : null}
      {!isAwaiting && outcome.responseNote ? (
        <Card>
          <View style={styles.labelled}>
            <AppText variant="label" weight="semiBold" tone="label">
              {copy.s131.yourNote}
            </AppText>
            <AppText variant="bodySmall">{outcome.responseNote}</AppText>
          </View>
        </Card>
      ) : null}
      <DisputeEvidenceList evidence={landlordEvidence} />
      {isAwaiting ? (
        <Footnote icon="shieldCheck">
          {copy.s131.note(DISPUTE_RESPONSE_DAYS)}
        </Footnote>
      ) : null}
    </DisputeFrame>
  );
}

function DisputeResponseForm(stateProps: DisputeStateProps) {
  const { dispute, onRefresh } = stateProps;
  const navigation = useLandlordNavigation();
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const respondToDispute = useRespondToDispute();
  /** A problem that stops the form before it is sent (files still going up). */
  const [blockingNotice, setBlockingNotice] = useState<string | null>(null);
  const evidence = useFileUploads({
    purpose: "EVIDENCE",
    acceptedKinds: EVIDENCE_KINDS,
    maximumCount: DISPUTE_EVIDENCE_LIMIT,
  });

  const { control, handleSubmit, formState, setError } =
    useForm<DisputeResponseFormValues>({
      resolver: zodResolver(disputeResponseFormSchemaFor(dispute)),
      mode: "onTouched",
      defaultValues: disputeResponseDefaultValues(dispute),
    });
  const response = useWatch({ control, name: "response" });

  const isSending = respondToDispute.isPending;
  const hasUnsavedChanges = formState.isDirty || evidence.files.length > 0;
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    hasUnsavedChanges && !isSending,
  );

  const send = handleSubmit((formValues) => {
    if (evidence.isUploading) {
      setBlockingNotice(copy.uploads.stillUploading);
      return;
    }
    if (evidence.hasFailedFile) {
      setBlockingNotice(copy.s131.failedFile);
      return;
    }
    setBlockingNotice(null);
    const request = disputeResponseRequest(
      dispute,
      formValues,
      evidence.readyFileIds,
    );
    respondToDispute.mutate(
      { disputeId: dispute.id, response: request },
      {
        onSuccess(answeredDispute) {
          const outcome = answeredDispute.response ?? request.response;
          allowLeaving();
          navigation.replace("DisputeResolved", {
            outcome,
            caseReference: answeredDispute.reference,
            amountKobo:
              outcome === "CORRECT_RECORD"
                ? (answeredDispute.correctedAmountKobo ??
                  request.correctedAmountKobo ??
                  dispute.yourRecord.amountKobo)
                : dispute.yourRecord.amountKobo,
            isRefundedWhole: isRefundedWhole(dispute),
            // "{Name} has been notified": the name comes with the case.
            tenantFirstName:
              firstNameOf(
                answeredDispute.tenantName ?? dispute.tenantName ?? "",
              ) || null,
          });
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "DISPUTE_NOT_AWAITING_YOU") {
            // Answered, withdrawn or escalated meanwhile: the refetch shows the read-only state.
            showToast(copy.states.changedWhileAway);
            void onRefresh();
            return;
          }
          const refusedFields = refusedDisputeResponseFields(error);
          if (refusedFields.length > 0) {
            for (const refusedField of refusedFields) {
              setError(refusedField.field, {
                message: refusedField.message ?? copy.s131.fieldRefused,
              });
            }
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
  }, announceFirstInvalidField);

  return (
    <DisputeFrame
      {...stateProps}
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s131.sendResponse}
            disabled={isOffline}
            isLoading={isSending}
            onPress={() => void send()}
          />
        </View>
      }
    >
      <DisputeRecord dispute={dispute} />
      <View style={styles.labelled}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.s131.yourResponse}
          <AppText variant="label" tone="deny">
            {" *"}
          </AppText>
        </AppText>
        <Controller
          control={control}
          name="response"
          render={({ field }) => (
            <SegmentedControl<DisputeResponse>
              accessibilityLabel={copy.s131.yourResponse}
              options={DISPUTE_RESPONSE_OPTIONS}
              value={field.value}
              isDisabled={isSending}
              onChangeValue={field.onChange}
            />
          )}
        />
      </View>
      {response === "CORRECT_RECORD" && isRefundedWhole(dispute) ? (
        <Footnote icon="info">
          {copy.s131.refundedWhole(
            formatNaira(dispute.yourRecord.amountKobo),
            firstNameOf(dispute.tenantName ?? "") || null,
          )}
        </Footnote>
      ) : null}
      {response === "CORRECT_RECORD" && !isRefundedWhole(dispute) ? (
        <Controller
          control={control}
          name="correctedAmount"
          render={({ field, fieldState }) => (
            <MoneyField
              label={copy.s131.correctedAmount}
              isRequired
              value={field.value}
              onChangeValue={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSending}
              error={fieldState.error?.message}
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="note"
        render={({ field, fieldState }) => (
          <TextArea
            label={`${disputeNoteLabel(dispute)} *`}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            ref={field.ref}
            editable={!isSending}
            maximumLength={DISPUTE_NOTE_MAXIMUM_LENGTH}
            error={fieldState.error?.message}
          />
        )}
      />
      <View style={styles.labelled}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.s131.yourEvidence}
        </AppText>
        {evidence.files.map((file) => (
          <UploadedFileRow
            key={file.localId}
            file={file}
            onRetryPress={() => evidence.retryFile(file.localId)}
            onRemovePress={() => evidence.removeFile(file.localId)}
          />
        ))}
        {evidence.canAddMore ? (
          <FileUploadZone
            uploads={evidence}
            icon="receipt"
            title={copy.s131.addEvidence}
            detail={copy.s131.addEvidenceDetail}
            isDisabled={isSending}
          />
        ) : null}
        {evidence.pickFailure ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={uploadFailureMessage(evidence.pickFailure)}
          />
        ) : null}
      </View>
      <Footnote icon="shieldCheck">
        {copy.s131.note(DISPUTE_RESPONSE_DAYS)}
      </Footnote>
      {blockingNotice ? (
        <Banner tone="check" announce="alert" message={blockingNotice} />
      ) : null}
      {unsavedChangesPrompt}
    </DisputeFrame>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 18, paddingTop: 8, paddingBottom: 24 },
  labelled: { gap: 8 },
  footer: { gap: 8 },
});
