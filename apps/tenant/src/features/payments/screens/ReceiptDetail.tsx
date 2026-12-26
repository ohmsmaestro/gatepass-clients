// 41 · Receipt (ReceiptDetail.dc.html)
import {
  formatDateTime,
  formatNaira,
  formatRelativeDayAndTime,
} from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  ErrorState,
  HeaderBar,
  Icon,
  type KeyValueRow,
  LogoTile,
  OfflineBanner,
  ReceiptCard,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { QrCode } from "@gatepass/mobile-ui/qr";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import type { Receipt } from "../api/paymentsApi";
import { useReceipt } from "../hooks/usePaymentHistory";
import { useReceiptActions } from "../hooks/useReceiptActions";
import {
  isEstateBillReceipt,
  isOffAppReceipt,
  isVoidedReceipt,
  payeeLineOf,
  receiptCoversOf,
  receiptMethodOf,
  receiptPurposeOf,
} from "../model/receiptView";

const receiptCopy = copy.payments.receipt;
const QR_EDGE = 96;
const NOT_FOUND_STATUS = 404;

/**
 * One receipt in full: what was paid, by whom, to whom and how, with the
 * QR anyone can scan to check it, "Share" and "PDF". "Report" opens 42;
 * once the payment has been reported the amber strip takes its place and
 * opens the case. A receipt that was opened before stays readable
 * without internet.
 */
export function ReceiptDetail() {
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"Receipt">();
  const receiptQuery = useReceipt(params.reference);
  const receipt = receiptQuery.data;
  const hasReceipt = receipt !== undefined;
  useEffect(() => {
    if (hasReceipt) {
      analytics.track("receipt_viewed", {});
    }
  }, [hasReceipt]);

  function openReport(shownReceipt: Receipt, paymentId: string) {
    navigation.navigate("Dispute", {
      subjectType: "PAYMENT",
      subjectId: paymentId,
      title: receiptPurposeOf(shownReceipt),
      amountKobo: shownReceipt.amountKobo,
      reference: shownReceipt.reference,
      paidOn: shownReceipt.paidAt,
    });
  }

  // A case is about the payment behind the receipt. A payment made
  // outside the app has none (it is answered on 44), a voided receipt has
  // nothing left to report, and a payment of estate bills is not the
  // landlord's to answer (the platform refuses that report).
  const reportablePaymentId =
    receipt !== undefined &&
    receipt.dispute === undefined &&
    !isOffAppReceipt(receipt) &&
    !isVoidedReceipt(receipt) &&
    !isEstateBillReceipt(receipt)
      ? (receipt.paymentId ?? undefined)
      : undefined;
  const header = (
    <HeaderBar
      title={receiptCopy.title}
      onBackPress={() => navigation.goBack()}
      rightSlot={
        receipt !== undefined && reportablePaymentId !== undefined ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => openReport(receipt, reportablePaymentId)}
          >
            <AppText variant="bodySmall" weight="semiBold" tone="deny">
              {receiptCopy.report}
            </AppText>
          </Pressable>
        ) : undefined
      }
    />
  );

  if (receipt === undefined) {
    const isNotFound =
      receiptQuery.isError &&
      toAppError(receiptQuery.error).status === NOT_FOUND_STATUS;
    return (
      <Screen contentStyle={styles.content}>
        {header}
        {isNotFound ? (
          <ErrorState title={receiptCopy.notFound} />
        ) : receiptQuery.isError ? (
          <LoadFailedState
            title={receiptCopy.errorTitle}
            error={receiptQuery.error}
            onRetryPress={() => void receiptQuery.refetch()}
            isRetrying={receiptQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={receiptCopy.loadingLabel}>
            <SkeletonBlock height={520} shape="card" />
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.content}>
      {header}
      {receiptQuery.isSavedCopy &&
      receiptQuery.isError &&
      receiptQuery.savedAt !== undefined ? (
        <OfflineBanner
          message={receiptCopy.savedCopy(
            formatRelativeDayAndTime(receiptQuery.savedAt),
          )}
          retryLabel={copy.common.tryAgain}
          onRetryPress={() => void receiptQuery.refetch()}
        />
      ) : null}
      <ReceiptBody receipt={receipt} />
    </Screen>
  );
}

function ReceiptBody({ receipt }: { receipt: Receipt }) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const tenantContext = useTenantContext();
  const isOnline = useIsOnline();
  const receiptActions = useReceiptActions(receipt);
  const { dispute } = receipt;

  const isVoided = isVoidedReceipt(receipt);
  const property = [tenantContext?.unitLabel, tenantContext?.estateName]
    .filter(Boolean)
    .join(", ");
  const rows: KeyValueRow[] = [
    { label: receiptCopy.reference, value: receipt.reference, isNumeric: true },
    { label: receiptCopy.date, value: formatDateTime(receipt.paidAt) },
    { label: receiptCopy.payer, value: receipt.payer.name },
    { label: receiptCopy.payee, value: payeeLineOf(receipt) },
    ...(property === ""
      ? []
      : [{ label: receiptCopy.property, value: property }]),
    {
      label: receiptCopy.covers,
      value: receiptCoversOf(receipt),
    },
    { label: receiptCopy.method, value: receiptMethodOf(receipt) },
    {
      label: receiptCopy.fee,
      value: formatNaira(receipt.feeKobo),
      isNumeric: true,
    },
  ];

  return (
    <>
      {dispute ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate("DisputeSent", { disputeId: dispute.id })
          }
        >
          <Banner tone="check" icon="warning">
            <AppText variant="bodySmall" weight="semiBold">
              {receiptCopy.reported(receiptCopy.disputeStatus[dispute.status])}
            </AppText>
          </Banner>
        </Pressable>
      ) : null}

      <ReceiptCard
        accessibilityLabel={receiptCopy.title}
        header={{
          mark: <LogoTile tone="lime" />,
          eyebrow: receiptCopy.eyebrow,
          title: receiptPurposeOf(receipt),
          amountKobo: receipt.amountKobo,
          pill: isVoided ? (
            <StatusPill tone="deny" label={receiptCopy.pill.voided} />
          ) : receipt.settlement.status === "REVERSED" ? (
            <StatusPill tone="neutral" label={receiptCopy.pill.refunded} />
          ) : (
            <StatusPill tone="lime" label={`✓ ${receiptCopy.pill.paid}`} />
          ),
        }}
        rows={rows}
        hasFooterTearLine
        footer={
          <View style={styles.verify}>
            <QrCode
              value={receipt.verifyUrl}
              size={QR_EDGE}
              accessibilityLabel={receiptCopy.qrLabel}
            />
            <AppText variant="meta" tone="secondary" style={styles.verifyNote}>
              {receiptCopy.qrNote}
            </AppText>
          </View>
        }
      />

      <View style={styles.actions}>
        <Button
          variant="secondary"
          style={styles.action}
          label={receiptCopy.share}
          leadingIcon={
            <Icon name="share" size={18} color={theme.colors.textPrimary} />
          }
          isLoading={receiptActions.isSharing}
          onPress={receiptActions.share}
        />
        <Button
          variant="secondary"
          style={styles.action}
          label={isOnline ? receiptCopy.pdf : receiptCopy.needsInternet}
          leadingIcon={
            <Icon name="download" size={18} color={theme.colors.textPrimary} />
          }
          disabled={!isOnline}
          isLoading={receiptActions.isOpeningPdf}
          onPress={receiptActions.openPdf}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  verify: { flexDirection: "row", alignItems: "center", gap: 14 },
  verifyNote: { flex: 1 },
  actions: { flexDirection: "row", gap: 12 },
  action: { flex: 1 },
});
