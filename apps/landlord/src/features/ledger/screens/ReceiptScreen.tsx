// 129 · Payment received (LandlordReceipt.dc.html)
import {
  AppText,
  Button,
  HeaderBar,
  PaymentReceiptCard,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  SkeletonListCard,
  Timeline,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { useCan } from "../../../shared/access/can";
import { analytics } from "../../../shared/analytics/analytics";
import { receiptReportRoute } from "../../../shared/api/adapters";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { environment } from "../../../shared/bootstrap/env";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useOpenStoredFile } from "../hooks/useLedgerMutations";
import { useReceipt } from "../hooks/useLedgerQueries";
import {
  type Receipt,
  presentReceipt,
  receiptShareMessage,
} from "../model/receipt";
import { useTrackWhen } from "../../../shared/analytics/analytics";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

/**
 * Receipt of one payment: what was paid, by whom, how it settled, and its
 * timeline. "Share" opens the share sheet with a summary and the receipt
 * PDF (the summary and the public link alone while there is no PDF);
 * "PDF" downloads the receipt file and hands it to the share sheet, to
 * open, save or print. A long press on the reference copies it. "Report" opens the payment's open
 * dispute (131) or, without one, support with the reference filled in.
 * Back leads to the previous screen, or the ledger (128).
 */
export function ReceiptScreen() {
  const theme = useTheme();
  const route = useLandlordRoute<"Receipt">();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openLedger);
  const showToast = useToast();
  const canRespondToDisputes = useCan("dispute.respond");
  // Optional chaining: in design preview the route can be opened bare.
  const reference = route.params?.reference ?? null;
  const receiptQuery = useReceipt(reference);
  const openStoredFile = useOpenStoredFile();
  const [isRefreshing, setIsRefreshing] = useState(false);
  /** Which button is fetching the PDF, for its spinner. */
  const [pendingAction, setPendingAction] = useState<"share" | "pdf" | null>(
    null,
  );

  const receipt = receiptQuery.data;
  const isPaidToEstate = route.params?.isPaidToEstate === true;
  const presentation = receipt
    ? presentReceipt(receipt, { isPaidToEstate })
    : null;
  useTrackWhen(receipt !== undefined, () =>
    analytics.track("lnd_receipt_viewed"),
  );

  function refresh() {
    setIsRefreshing(true);
    void receiptQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function report(shownReceipt: Receipt, openDisputeId: string | null) {
    const reportRoute = receiptReportRoute(openDisputeId, canRespondToDisputes);
    if (reportRoute.kind === "dispute") {
      destinations.openDispute(reportRoute.disputeId);
    } else {
      destinations.openSupportChat(
        copy.s129.reportMessage(shownReceipt.reference),
      );
    }
  }

  function shareSummary(shownReceipt: Receipt) {
    // A closed share sheet is not a failure: nothing to say.
    Share.share({
      title: copy.s129.shareTitle,
      message: receiptShareMessage(shownReceipt, environment.publicWebUrl),
    }).catch(() => undefined);
  }

  function share(shownReceipt: Receipt) {
    analytics.track("lnd_receipt_shared", { kind: "share" });
    if (!shownReceipt.pdfUrl && !shownReceipt.pdfFileId) {
      shareSummary(shownReceipt);
      return;
    }
    setPendingAction("share");
    sharePdf(shownReceipt, {
      message: receiptShareMessage(shownReceipt, environment.publicWebUrl),
      // The summary still goes out when the PDF cannot be fetched.
      onFailure: () => shareSummary(shownReceipt),
    });
  }

  function openPdf(shownReceipt: Receipt) {
    analytics.track("lnd_receipt_shared", { kind: "pdf" });
    setPendingAction("pdf");
    sharePdf(shownReceipt, {});
  }

  function copyReference(shownReceipt: Receipt) {
    void Clipboard.setStringAsync(shownReceipt.reference).then(() =>
      showToast(copy.s129.referenceCopied),
    );
  }

  function sharePdf(
    shownReceipt: Receipt,
    options: { message?: string; onFailure?: () => void },
  ) {
    // The receipt carries a short-lived link of its PDF; the stored file
    // is asked for only when it does not (the PDF was not ready then).
    const sharedFile = {
      fallbackName: `gatepass-receipt-${shownReceipt.reference}`,
      message: options.message,
      title: copy.s129.shareTitle,
    };
    openStoredFile.mutate(
      shownReceipt.pdfUrl
        ? { ...sharedFile, url: shownReceipt.pdfUrl }
        : { ...sharedFile, fileId: shownReceipt.pdfFileId },
      {
        onSettled() {
          setPendingAction(null);
        },
        onError(thrownValue) {
          if (options.onFailure) {
            options.onFailure();
            return;
          }
          const error = toAppError(thrownValue);
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : error.code === "UNEXPECTED_ERROR" || error.status === 404
                ? copy.s129.pdfFailed
                : generalErrorMessage(error),
          );
        },
      },
    );
  }

  return (
    <Screen isScrollable={false} contentStyle={fixedHeaderScreenStyle}>
      <HeaderBar
        title={isPaidToEstate ? copy.s129.paidToEstateTitle : copy.s129.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
        rightSlot={
          receipt && presentation ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={copy.s129.report}
              hitSlop={14}
              onPress={() => report(receipt, presentation.openDisputeId)}
            >
              <AppText variant="body" weight="semiBold" tone="deny">
                {copy.s129.report}
              </AppText>
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
            colors={[theme.colors.accent]}
          />
        }
      >
        {receipt && presentation ? (
          <>
            <StaleDataBanner
              error={receiptQuery.error}
              dataUpdatedAt={receiptQuery.dataUpdatedAt}
              onRetryPress={refresh}
            />
            <PaymentReceiptCard
              label={presentation.label}
              pill={presentation.pill}
              amountKobo={presentation.amountKobo}
              payerLine={presentation.payerLine}
              rows={presentation.rows.map((row) =>
                row.label === copy.s129.reference
                  ? {
                      ...row,
                      onLongPress: () => copyReference(receipt),
                      longPressHint: copy.s129.referenceCopyHint,
                    }
                  : row,
              )}
            />
            {presentation.timeline.length > 0 ? (
              <View style={styles.section}>
                <AppText variant="eyebrow" tone="secondary">
                  {copy.s129.timeline}
                </AppText>
                <Timeline
                  accessibilityLabel={copy.s129.timeline}
                  events={presentation.timeline}
                />
              </View>
            ) : null}
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button
                  label={copy.s129.share}
                  variant="secondary"
                  dimension="medium"
                  isLoading={pendingAction === "share"}
                  disabled={pendingAction === "pdf"}
                  onPress={() => share(receipt)}
                />
              </View>
              {receipt.pdfFileId ? (
                <View style={styles.action}>
                  <Button
                    label={copy.s129.pdf}
                    variant="secondary"
                    dimension="medium"
                    isLoading={pendingAction === "pdf"}
                    disabled={pendingAction === "share"}
                    onPress={() => openPdf(receipt)}
                  />
                </View>
              ) : null}
            </View>
          </>
        ) : receiptQuery.isError || reference === null ? (
          <LoadFailedState
            error={receiptQuery.error}
            onRetryPress={() => void receiptQuery.refetch()}
            isRetrying={receiptQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.s129.loading}>
            <SkeletonBlock height={150} shape="card" />
            <SkeletonKeyValueCard rowCount={6} />
            <SkeletonListCard rowCount={3} />
          </SkeletonGroup>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 16, paddingTop: 4, paddingBottom: 24 },
  section: { gap: 8 },
  actions: { flexDirection: "row", gap: 12 },
  action: { flex: 1 },
});
