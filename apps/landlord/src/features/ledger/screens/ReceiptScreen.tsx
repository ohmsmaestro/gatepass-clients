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

/**
 * Receipt of one payment: what was paid, by whom, how it settled, and its
 * timeline. "Share" opens the share sheet with a summary and the public
 * link; "PDF" opens the receipt file. "Report" opens the payment's open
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

  const receipt = receiptQuery.data;
  const presentation = receipt ? presentReceipt(receipt) : null;

  function refresh() {
    setIsRefreshing(true);
    void receiptQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function report(shownReceipt: Receipt, openDisputeId: string | null) {
    if (openDisputeId !== null && canRespondToDisputes) {
      destinations.openDispute(openDisputeId);
    } else {
      destinations.openSupportChat(
        copy.s129.reportMessage(shownReceipt.reference),
      );
    }
  }

  function share(shownReceipt: Receipt) {
    // A closed share sheet is not a failure: nothing to say.
    Share.share({
      title: copy.s129.shareTitle,
      message: receiptShareMessage(shownReceipt, environment.publicWebUrl),
    }).catch(() => undefined);
  }

  function openPdf(shownReceipt: Receipt) {
    // The receipt carries a short-lived link of its PDF; the stored file
    // is asked for only when it does not (the PDF was not ready then).
    openStoredFile.mutate(
      shownReceipt.pdfUrl
        ? { url: shownReceipt.pdfUrl }
        : { fileId: shownReceipt.pdfFileId },
      {
        onError(thrownValue) {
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
    <Screen isScrollable={false}>
      <HeaderBar
        title={copy.s129.title}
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
              rows={presentation.rows}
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
                  onPress={() => share(receipt)}
                />
              </View>
              {receipt.pdfFileId ? (
                <View style={styles.action}>
                  <Button
                    label={copy.s129.pdf}
                    variant="secondary"
                    dimension="medium"
                    isLoading={openStoredFile.isPending}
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
