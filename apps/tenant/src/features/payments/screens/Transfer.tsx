// 37 · Bank transfer pending (Transfer.dc.html)
import { formatAccountNumber, formatCountdown } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  HeaderBar,
  IconButton,
  MoneyText,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { copyToClipboard } from "../../../lib/externalLinks";
import { PaymentStatusCard } from "../components/PaymentStatusCard";
import { useCheckPayment } from "../hooks/usePaymentIntent";
import { usePendingPaymentScreen } from "../hooks/usePendingPaymentScreen";

const transferCopy = copy.payments.transfer;
/** "Checking with the bank…" shows this long after "I've sent the money". */
const CHECKING_MILLISECONDS = 20_000;
/** "Copied" turns back into "Copy" after this long. */
const COPIED_MILLISECONDS = 2_000;
const KOBO_PER_NAIRA = 100;

type CheckState = "idle" | "checking" | "stillWaiting";

/**
 * The account made for this payment, the exact amount to send and a live
 * wait for the bank. The payment is confirmed by the platform only: "I've
 * sent the money" asks the bank now but never moves to the receipt by
 * itself. Leaving the screen keeps the payment; it can be reopened from
 * the "Payment in progress" banner.
 */
export function Transfer() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"TransferPending">();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const checkPayment = useCheckPayment();
  const {
    paymentQuery,
    intent,
    isExpired,
    secondsLeft,
    chooseAnotherMethod: cancelAndChooseAgain,
    isCancelling,
    leaveToCheckout,
  } = usePendingPaymentScreen(params.intentId);
  const [checkState, setCheckState] = useState<CheckState>("idle");
  const [isNumberCopied, setNumberCopied] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  // A link to a payment (`payments/{id}`) lands here whatever its method:
  // a USSD payment belongs on its own waiting screen.
  const isUssdPayment =
    intent !== undefined &&
    intent.method === "USSD" &&
    intent.virtualAccount === undefined;
  useEffect(() => {
    if (isUssdPayment) {
      navigation.replace("UssdPending", { intentId: params.intentId });
    }
  }, [isUssdPayment, navigation, params.intentId]);

  const header = (
    <HeaderBar
      title={transferCopy.title}
      onBackPress={() => navigation.goBack()}
    />
  );

  if (intent === undefined) {
    return (
      <Screen contentStyle={styles.content}>
        {header}
        {paymentQuery.isError ? (
          <LoadFailedState
            title={transferCopy.errorTitle}
            error={paymentQuery.error}
            onRetryPress={() => void paymentQuery.refetch()}
            isRetrying={paymentQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={transferCopy.loadingLabel}>
            <View style={styles.content}>
              <View style={styles.amount}>
                <SkeletonBlock height={14} width="30%" />
                <SkeletonBlock height={40} width="60%" />
              </View>
              <SkeletonKeyValueCard rowCount={3} />
              <SkeletonBlock height={72} shape="card" />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const account = intent.virtualAccount;
  const amountKobo = account?.amountKobo ?? intent.totalKobo;

  if (isExpired || account === undefined) {
    return (
      <Screen
        contentStyle={styles.content}
        footer={
          <Button label={transferCopy.startAgain} onPress={leaveToCheckout} />
        }
      >
        {header}
        <PaymentStatusCard
          state="expired"
          title={
            isExpired ? transferCopy.expiredTitle : transferCopy.errorTitle
          }
          body={isExpired ? transferCopy.expiredBody : transferCopy.noAccount}
        />
      </Screen>
    );
  }

  function copyAmount() {
    // The bank app wants the number alone: 1875000, not ₦1,875,000.
    const nairaText = String(amountKobo / KOBO_PER_NAIRA);
    void copyToClipboard(nairaText).then((wasCopied) => {
      if (wasCopied) {
        analytics.track("transfer_detail_copied", { field: "amount" });
        showToast(transferCopy.amountCopied);
      }
    });
  }

  function copyAccountNumber(accountNumber: string) {
    void copyToClipboard(accountNumber).then((wasCopied) => {
      if (!wasCopied) {
        return;
      }
      analytics.track("transfer_detail_copied", { field: "account" });
      setNumberCopied(true);
      timers.current.push(
        setTimeout(() => setNumberCopied(false), COPIED_MILLISECONDS),
      );
    });
  }

  function checkNow() {
    setCheckState("checking");
    analytics.track("transfer_check_tapped");
    checkPayment.mutate(params.intentId);
    timers.current.push(
      setTimeout(() => setCheckState("stillWaiting"), CHECKING_MILLISECONDS),
    );
  }

  const countdown = formatCountdown(secondsLeft);
  const status =
    intent.status === "PROCESSING"
      ? {
          title: transferCopy.processingTitle,
          body: transferCopy.processingBody,
        }
      : checkState === "checking"
        ? { title: transferCopy.checkingTitle, body: transferCopy.checkingBody }
        : checkState === "stillWaiting"
          ? {
              title: transferCopy.stillWaitingTitle,
              body: transferCopy.stillWaitingBody(countdown),
            }
          : {
              title: transferCopy.waitingTitle,
              body: transferCopy.waitingBody(countdown),
            };
  const ussdHint =
    account.ussdHint != null && account.ussdHint !== ""
      ? transferCopy.ussdHint(account.ussdHint)
      : undefined;

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          <Button
            label={transferCopy.sent}
            disabled={!isOnline || checkState === "checking" || isCancelling}
            onPress={checkNow}
          />
          <Button
            variant="secondary"
            label={transferCopy.useAnotherMethod}
            disabled={!isOnline}
            isLoading={isCancelling}
            onPress={cancelAndChooseAgain}
          />
        </View>
      }
    >
      {header}

      <View style={styles.amount}>
        <AppText variant="bodySmall" tone="secondary">
          {transferCopy.sendExactly}
        </AppText>
        <View style={styles.amountRow}>
          <MoneyText amountKobo={amountKobo} dimension="hero" />
          <IconButton
            icon="copy"
            variant="plain"
            accessibilityLabel={transferCopy.copyAmount}
            onPress={copyAmount}
          />
        </View>
      </View>

      {intent.warnings?.includes("CHARGE_UNDER_DISPUTE") ? (
        <Banner tone="check" message={copy.payments.checkout.underDispute} />
      ) : null}

      <Card style={styles.account}>
        <AccountField label={transferCopy.bank} value={account.bankName} />
        <View
          style={[styles.numberRow, { borderTopColor: theme.colors.hairline }]}
        >
          <View style={styles.numberWords}>
            <AppText variant="meta" tone="secondary">
              {transferCopy.accountNumber}
            </AppText>
            <AppText
              accessibilityLabel={account.accountNumber.split("").join(" ")}
              style={{
                fontFamily: theme.fonts.numeric.bold,
                fontSize: theme.fontSizes.statistic,
                fontVariant: ["tabular-nums"],
              }}
            >
              {formatAccountNumber(account.accountNumber)}
            </AppText>
          </View>
          <Button
            variant="secondary"
            dimension="small"
            isBlock={false}
            accessibilityLabel={
              isNumberCopied
                ? transferCopy.copied
                : transferCopy.copyAccountNumber
            }
            label={isNumberCopied ? transferCopy.copied : transferCopy.copy}
            onPress={() => copyAccountNumber(account.accountNumber)}
          />
        </View>
        <View style={[styles.divided, { borderTopColor: theme.colors.hairline }]}>
          <AccountField
            label={transferCopy.accountName}
            value={account.accountName}
          />
        </View>
        <Banner
          tone="allow"
          icon="shieldCheck"
          variant="row"
          message={transferCopy.onlyForYou}
        />
      </Card>

      <PaymentStatusCard title={status.title} body={status.body} />

      {!isOnline ? (
        <Banner tone="check" message={transferCopy.offline} announce="alert" />
      ) : null}

      {ussdHint ? (
        <AppText variant="bodySmall" tone="secondary" align="center">
          {ussdHint.before}
          <AppText variant="bodySmall" weight="bold">
            {ussdHint.dialString}
          </AppText>
          {ussdHint.after}
        </AppText>
      ) : null}
    </Screen>
  );
}

function AccountField({ label, value }: { label: string; value: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={styles.field}
    >
      <AppText variant="meta" tone="secondary">
        {label}
      </AppText>
      <AppText weight="semiBold">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  amount: { alignItems: "center", gap: 4, paddingVertical: 4 },
  amountRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  account: { gap: 12 },
  field: { gap: 2 },
  numberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  numberWords: { flex: 1, gap: 2 },
  divided: { borderTopWidth: 1, paddingTop: 12 },
  footer: { gap: 10 },
});
