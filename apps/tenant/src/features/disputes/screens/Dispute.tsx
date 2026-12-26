// 42 · Report a problem (Dispute.dc.html)
import { formatDate, formatNaira } from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Card,
  FileRow,
  HeaderBar,
  ListCard,
  ListRow,
  MoneyText,
  RadioCardList,
  Screen,
  TextArea,
  UploadButton,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type { PhotoSource } from "../../../lib/upload";
import { useRejectOffAppPayment, useReportPayment } from "../hooks/useDisputes";
import {
  type EvidencePhotoProblem,
  useEvidencePhoto,
} from "../hooks/useEvidencePhoto";
import {
  type DisputeReason,
  MAXIMUM_STATEMENT_LENGTH,
  isStatementMissing,
  reasonOptionsFor,
} from "../model/disputeView";

function photoProblemMessage(problem: EvidencePhotoProblem): string {
  const disputeCopy = copy.disputes.dispute;
  switch (problem) {
    case "permissionDenied":
      return disputeCopy.photoPermissionDenied;
    case "tooLarge":
      return disputeCopy.photoTooLarge;
    case "wrongType":
      return disputeCopy.photoWrongType;
    case "notUsable":
      return disputeCopy.photoNotUsable;
  }
}

/**
 * The report form, opened from a receipt ("Report") or from "No, that's
 * not right" on a payment the landlord recorded (44). The chip names the
 * payment the report is about; the reasons fit the kind of payment. "Send
 * report" opens a case and goes to 43; a payment that already has an open
 * case opens that case instead.
 */
export function Dispute() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"Dispute">();
  const { subjectType, subjectId, title, amountKobo, reference, paidOn } =
    route.params;
  const isOnline = useIsOnline();
  const showToast = useToast();
  const disputeCopy = copy.disputes.dispute;
  const reasonOptions = reasonOptionsFor(subjectType);
  const reportPayment = useReportPayment();
  const rejectOffAppPayment = useRejectOffAppPayment();
  const { keyFor, renewKey } = useSubmissionKey();
  const { photo, choosePhoto, retryUpload, removePhoto } = useEvidencePhoto();

  const [reason, setReason] = useState<DisputeReason>(
    reasonOptions[0]?.value ?? "OTHER",
  );
  const [statement, setStatement] = useState("");
  const [hasTriedToSend, setHasTriedToSend] = useState(false);
  const [isPhotoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSending = reportPayment.isPending || rejectOffAppPayment.isPending;
  const hasStatementError =
    hasTriedToSend && isStatementMissing(reason, statement);

  function openPhotoSource(source: PhotoSource) {
    setPhotoSheetOpen(false);
    void choosePhoto(source);
  }

  function showSendError(thrownValue: unknown) {
    const appError = toAppError(thrownValue);
    if (appError.code === "DISPUTE_ALREADY_OPEN") {
      setErrorMessage(disputeCopy.alreadyOpen);
      return;
    }
    if (appError.code === "OFFAPP_ALREADY_ANSWERED") {
      setErrorMessage(disputeCopy.alreadyAnswered);
      return;
    }
    if (appError.code === "IDEMPOTENCY_KEY_REUSED") {
      renewKey();
    }
    const isPhotoRefused = appError.details.some((errorDetail) =>
      errorDetail.field?.startsWith("evidenceFileIds"),
    );
    if (isPhotoRefused) {
      removePhoto("notUsable");
      return;
    }
    // A refused field (an estate bill's payment, for one) carries its own
    // sentence; the envelope's message only says the details are not valid.
    setErrorMessage(
      appError.fieldMessage("subjectId") ?? generalErrorMessage(appError),
    );
  }

  function sendReport() {
    setHasTriedToSend(true);
    if (isStatementMissing(reason, statement)) {
      return;
    }
    setErrorMessage(null);
    const evidenceFileIds = photo.fileId === null ? [] : [photo.fileId];
    const trimmedStatement = statement.trim();

    if (subjectType === "OFF_APP_PAYMENT") {
      rejectOffAppPayment.mutate(
        {
          offAppPaymentId: subjectId,
          request: {
            reason,
            statement: trimmedStatement === "" ? undefined : trimmedStatement,
            evidenceFileIds,
          },
        },
        {
          onSuccess(answer) {
            if (answer.dispute) {
              navigation.replace("DisputeSent", {
                disputeId: answer.dispute.id,
                isNew: true,
              });
              return;
            }
            // The platform flagged the record without opening a case.
            showToast(disputeCopy.answeredWithoutCase);
            navigation.popToTop();
            navigation.navigate("MainTabs", { screen: "Payments" });
          },
          onError: showSendError,
        },
      );
      return;
    }

    const request = {
      subjectType,
      subjectId,
      reason,
      statement: trimmedStatement,
      evidenceFileIds,
    };
    reportPayment.mutate(
      { request, idempotencyKey: keyFor(request) },
      {
        onSuccess(reportOutcome) {
          renewKey();
          navigation.replace("DisputeSent", {
            disputeId: reportOutcome.disputeId,
            isNew: reportOutcome.isNew,
          });
        },
        onError: showSendError,
      },
    );
  }

  return (
    <Screen
      footer={
        <Button
          label={isOnline ? disputeCopy.sendReport : copy.common.needsInternet}
          disabled={!isOnline || photo.status === "uploading"}
          isLoading={isSending}
          onPress={sendReport}
        />
      }
    >
      <HeaderBar
        title={disputeCopy.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <AppText tone="secondary">{disputeCopy.intro}</AppText>
        <Card>
          <View style={styles.subject}>
            <View
              accessible
              accessibilityLabel={disputeCopy.subjectLine(
                title,
                formatNaira(amountKobo),
              )}
              style={styles.subjectLine}
            >
              <AppText weight="bold">
                {disputeCopy.subjectPrefix(title)}
              </AppText>
              <MoneyText amountKobo={amountKobo} dimension="small" />
            </View>
            <AppText variant="meta" tone="secondary">
              {reference
                ? disputeCopy.referenceLine(reference, formatDate(paidOn))
                : formatDate(paidOn)}
            </AppText>
          </View>
        </Card>
        <View style={styles.group}>
          <AppText variant="label">{disputeCopy.whatsWrong}</AppText>
          <RadioCardList
            accessibilityLabel={disputeCopy.whatsWrong}
            options={reasonOptions}
            value={reason}
            onChangeValue={(selectedReason) => {
              setReason(selectedReason);
              setErrorMessage(null);
            }}
            isDisabled={isSending}
          />
        </View>
        <TextArea
          label={disputeCopy.tellUsMore}
          value={statement}
          onChangeText={(enteredText) => {
            setStatement(enteredText);
            setErrorMessage(null);
          }}
          maximumLength={MAXIMUM_STATEMENT_LENGTH}
          editable={!isSending}
          error={hasStatementError ? disputeCopy.tellUsMoreRequired : undefined}
        />
        <View style={styles.group}>
          {photo.status === "empty" ? (
            <UploadButton
              title={disputeCopy.addScreenshot}
              icon="image"
              isDisabled={isSending}
              onPress={() => setPhotoSheetOpen(true)}
            />
          ) : (
            <FileRow
              fileName={disputeCopy.photoName}
              detail={
                photo.status === "uploading"
                  ? disputeCopy.photoUploading
                  : photo.status === "failed"
                    ? disputeCopy.photoFailed
                    : disputeCopy.photoReady
              }
              status={photo.status}
              removeAccessibilityLabel={disputeCopy.photoRemove}
              onRemovePress={isSending ? undefined : () => removePhoto()}
              retryLabel={disputeCopy.photoRetry}
              onRetryPress={retryUpload}
            />
          )}
          {photo.problem !== null ? (
            <Banner
              tone="deny"
              variant="row"
              announce="alert"
              message={photoProblemMessage(photo.problem)}
            />
          ) : null}
        </View>
        {errorMessage !== null ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={errorMessage}
          />
        ) : null}
      </View>
      <BottomSheet
        isOpen={isPhotoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        title={disputeCopy.photoSheetTitle}
      >
        <View style={styles.sheet}>
          <ListCard accessibilityLabel={disputeCopy.photoSheetTitle}>
            <ListRow
              title={disputeCopy.takePhoto}
              onPress={() => openPhotoSource("camera")}
            />
            <ListRow
              title={disputeCopy.chooseFromLibrary}
              onPress={() => openPhotoSource("library")}
            />
          </ListCard>
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 16 },
  subject: { gap: 4 },
  subjectLine: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline" },
  group: { gap: 10 },
  sheet: { paddingBottom: 8 },
});
