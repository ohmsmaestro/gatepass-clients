// 38 · Rent paid receipt (PaySuccess.dc.html)
import { formatDate, formatNaira, formatTime } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Icon,
  type KeyValueRow,
  MoneyText,
  ReceiptCard,
  ResultScreen,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  ThemeProvider,
  useTheme,
} from "@gatepass/mobile-ui";
import { QrCode } from "@gatepass/mobile-ui/qr";
import { coreColors } from "@gatepass/tokens";
import { useEffect } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import type { PaymentIntent, Receipt } from "../api/paymentsApi";
import { useReceipt } from "../hooks/usePaymentHistory";
import { usePaymentIntent } from "../hooks/usePaymentIntent";
import { useReceiptActions } from "../hooks/useReceiptActions";
import { payeeLineOf, receiptMethodOf } from "../model/receiptView";

const successCopy = copy.payments.success;
const QR_EDGE = 84;

/**
 * The green result after a payment for rent or bills, with the receipt
 * the landlord also got. Reached only from a payment the platform has
 * confirmed; while a wallet payment takes its last moment the screen
 * waits, and a failure goes to 39. The swipe and the Android back button
 * are off: "Done" is the way on.
 */
export function PaySuccess() {
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"PaymentSuccess">();
  const paymentQuery = usePaymentIntent(params.intentId);
  const intent = paymentQuery.data;
  const receiptQuery = useReceipt(intent?.receiptReference);
  const receipt = receiptQuery.data;
  const receiptActions = useReceiptActions(receipt);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  const status = intent?.status;
  useEffect(() => {
    if (status === "FAILED") {
      navigation.replace("PaymentFailed", { intentId: params.intentId });
    }
  }, [navigation, params.intentId, status]);

  function finish() {
    navigation.popToTop();
    navigation.navigate("MainTabs", { screen: "Home" });
  }

  if (intent === undefined || intent.status !== "SUCCEEDED") {
    return (
      <Screen scheme="light" contentStyle={styles.loading}>
        {paymentQuery.isError && intent === undefined ? (
          <LoadFailedState
            error={paymentQuery.error}
            onRetryPress={() => void paymentQuery.refetch()}
            isRetrying={paymentQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={successCopy.loadingLabel}>
            <View style={styles.loading}>
              <SkeletonBlock height={120} shape="hero" />
              <SkeletonKeyValueCard rowCount={5} />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const paidUntil = receipt?.paidUntil ?? null;
  return (
    <ResultScreen
      scheme="success"
      heading={
        receipt === undefined || paidUntil !== null
          ? successCopy.heading
          : successCopy.headingBills
      }
      primaryAction={{ label: successCopy.done, onPress: finish }}
      footer={
        <View style={styles.actions}>
          {receipt !== undefined ? (
            <Button
              variant="secondary"
              style={styles.action}
              label={successCopy.shareReceipt}
              leadingIcon={<ShareIcon />}
              onPress={receiptActions.share}
            />
          ) : null}
          <Button
            style={styles.action}
            label={successCopy.done}
            onPress={finish}
          />
        </View>
      }
    >
      <View style={styles.result}>
        <MoneyText
          amountKobo={receipt?.amountKobo ?? intent.totalKobo}
          dimension="hero"
        />
        {paidUntil !== null ? (
          <PaidUntilPill text={successCopy.paidUntil(formatDate(paidUntil))} />
        ) : null}
        <View style={styles.receipt}>
          {receipt !== undefined ? (
            <SuccessReceipt receipt={receipt} />
          ) : (
            <PendingReceipt
              intent={intent}
              isLoading={receiptQuery.isPending && !receiptQuery.isError}
            />
          )}
        </View>
      </View>
    </ResultScreen>
  );
}

/** The dark pill under the amount: "Paid until 5 Jan 2028". */
function PaidUntilPill({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.pill,
        {
          borderRadius: theme.radii.pill,
          backgroundColor: coreColors.nightGreen,
        },
      ]}
    >
      <AppText variant="bodySmall" weight="semiBold">
        {text}
      </AppText>
    </View>
  );
}

function ShareIcon() {
  const theme = useTheme();
  return <Icon name="share" size={18} color={theme.colors.textPrimary} />;
}

/** The white receipt card: reference and QR, the tear line, the lines paid and "got the same receipt". */
function SuccessReceipt({ receipt }: { receipt: Receipt }) {
  const rows: KeyValueRow[] = [
    ...receipt.covers.map((line) => ({
      label: line.label,
      value: formatNaira(line.amountKobo),
      isNumeric: true,
    })),
    {
      label: successCopy.fee,
      value:
        receipt.feeKobo === 0
          ? successCopy.feeFree
          : formatNaira(receipt.feeKobo),
      isNumeric: receipt.feeKobo !== 0,
      ...(receipt.feeKobo === 0 ? { valueTone: "allow" as const } : {}),
    },
    { label: successCopy.paidWith, value: receiptMethodOf(receipt) },
    { label: successCopy.payee, value: payeeLineOf(receipt) },
  ];
  return (
    <ReceiptCard
      accessibilityLabel={successCopy.receiptLabel}
      lead={
        <View style={styles.receiptLead}>
          <View style={styles.receiptWords}>
            <AppText variant="meta" tone="secondary">
              {successCopy.reference}
            </AppText>
            <ReferenceText reference={receipt.reference} />
            <AppText variant="meta" tone="secondary">
              {`${formatDate(receipt.paidAt)} · ${formatTime(receipt.paidAt)}`}
            </AppText>
          </View>
          <QrCode
            value={receipt.verifyUrl}
            size={QR_EDGE}
            accessibilityLabel={successCopy.qrLabel}
          />
        </View>
      }
      rows={rows}
      footer={
        <Banner
          tone="allow"
          icon="shieldCheck"
          variant="row"
          message={successCopy.sameReceipt(receipt.payee.name)}
        />
      }
    />
  );
}

function ReferenceText({ reference }: { reference: string }) {
  const theme = useTheme();
  return (
    <AppText
      selectable
      style={{
        fontFamily: theme.fonts.numeric.bold,
        fontSize: theme.fontSizes.bodyLarge,
      }}
    >
      {reference}
    </AppText>
  );
}

/** The payment is confirmed but its receipt is not readable yet: the amount and the method, and where the receipt will be. */
function PendingReceipt({
  intent,
  isLoading,
}: {
  intent: PaymentIntent;
  isLoading: boolean;
}) {
  if (isLoading && intent.receiptReference !== undefined) {
    return (
      <ThemeProvider scheme="light">
        <SkeletonGroup accessibilityLabel={successCopy.receiptLoading}>
          <SkeletonKeyValueCard rowCount={5} />
        </SkeletonGroup>
      </ThemeProvider>
    );
  }
  const rows: KeyValueRow[] = [
    {
      label: successCopy.total,
      value: formatNaira(intent.totalKobo),
      isNumeric: true,
    },
    ...(intent.method === undefined
      ? []
      : [
          {
            label: successCopy.paidWith,
            value: copy.payments.methods.name[intent.method],
          },
        ]),
  ];
  return (
    <ReceiptCard
      accessibilityLabel={successCopy.receiptLabel}
      rows={rows}
      footer={
        <AppText variant="bodySmall" tone="secondary">
          {successCopy.receiptLater}
        </AppText>
      }
    />
  );
}

const styles = StyleSheet.create({
  loading: { gap: 16, paddingTop: 24 },
  result: { alignItems: "center", gap: 12 },
  pill: { paddingHorizontal: 14, paddingVertical: 6 },
  receipt: { alignSelf: "stretch", marginTop: 4 },
  receiptLead: { flexDirection: "row", alignItems: "center", gap: 12 },
  receiptWords: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
});
