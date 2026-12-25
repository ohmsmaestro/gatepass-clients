// 39 · Payment failed (PaymentFailed.dc.html)
import { formatNaira } from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  type KeyValueRow,
  ResultScreen,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  useToast,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { useMoneyStateStore } from "../../../state/moneyState";
import { usePaymentIntent } from "../hooks/usePaymentIntent";
import { usePaymentRouting } from "../hooks/usePaymentRouting";
import { useStartPayment } from "../hooks/useStartPayment";

const failedCopy = copy.payments.failed;

/**
 * A payment the bank did not complete: the bank's reason in plain words,
 * what was attempted and the ways on. A USSD failure is steered to bank
 * transfer. When the amount sent did not match (`AMOUNT_MISMATCH`) the
 * money is in the wallet and the way on is to pay from it.
 *
 * The payment answer does not say whether the bank debited the payer, so
 * the design's "No money left your account." is replaced by the careful
 * sentence of TEN-175 and the status reads "Failed".
 */
export function PaymentFailed() {
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"PaymentFailed">();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const paymentQuery = usePaymentIntent(params.intentId);
  const intent = paymentQuery.data;
  const lastUssdBank = useMoneyStateStore(
    (moneyState) => moneyState.lastUssdBank,
  );
  const lastAttempt = useMoneyStateStore((moneyState) => moneyState.lastAttempt);
  const isPower = intent?.purpose === "POWER";
  const startPayment = useStartPayment();
  const { openStarted } = usePaymentRouting();
  const { keyFor } = useSubmissionKey();

  if (intent === undefined) {
    return (
      <Screen contentStyle={styles.loading}>
        {paymentQuery.isError ? (
          <LoadFailedState
            error={paymentQuery.error}
            onRetryPress={() => void paymentQuery.refetch()}
            isRetrying={paymentQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={failedCopy.loadingLabel}>
            <View style={styles.loading}>
              <SkeletonBlock height={120} shape="hero" />
              <SkeletonKeyValueCard rowCount={4} />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const failure = intent.failure;
  const isMismatch = failure?.code === "AMOUNT_MISMATCH";
  const totalText = formatNaira(intent.totalKobo);
  const reference = intent.receiptReference ?? intent.id;

  function chooseAnother() {
    if (isPower) {
      navigation.popTo("Power");
    } else {
      navigation.popTo("PayRent");
    }
  }

  function getHelp() {
    navigation.navigate("SupportChat", {
      draft: failedCopy.helpDraft(reference),
    });
  }

  function payByTransfer() {
    // The same bills (or the same token) again, by transfer. What was
    // being paid is only known while the app stays open; otherwise the
    // checkout is the way back.
    if (!isOnline) {
      showToast(copy.payments.methods.needsInternet);
      return;
    }
    if (lastAttempt === null || lastAttempt.intentId !== params.intentId) {
      chooseAnother();
      return;
    }
    const retry = {
      method: "BANK_TRANSFER" as const,
      ...(lastAttempt.chargeIds === undefined
        ? {}
        : { chargeIds: lastAttempt.chargeIds }),
      ...(lastAttempt.power === undefined ? {} : { power: lastAttempt.power }),
    };
    startPayment.mutate(
      { ...retry, idempotencyKey: keyFor(retry) },
      {
        onSuccess: ({ intent: newIntent, purchaseId }) =>
          openStarted({
            intent: newIntent,
            method: "BANK_TRANSFER",
            purchaseId,
            transition: "replace",
          }),
        onError: () => showToast(failedCopy.transferFailed),
      },
    );
  }

  const methodName =
    intent.method === undefined
      ? undefined
      : intent.method === "USSD" && lastUssdBank !== null && lastUssdBank.name
        ? `${copy.payments.methods.name.USSD} · ${lastUssdBank.name}`
        : copy.payments.methods.name[intent.method];
  const rows: KeyValueRow[] = [
    { label: failedCopy.amount, value: totalText, isNumeric: true },
    ...(methodName === undefined
      ? []
      : [{ label: failedCopy.paidWith, value: methodName }]),
    ...(intent.receiptReference === undefined
      ? []
      : [
          {
            label: failedCopy.reference,
            value: intent.receiptReference,
            isNumeric: true,
          },
        ]),
    {
      label: failedCopy.status,
      value: isMismatch
        ? failedCopy.mismatchStatus
        : failedCopy.statusFailedUnknown,
      valueTone: isMismatch ? "check" : "deny",
    },
  ];

  if (isMismatch) {
    return (
      <ResultScreen
        scheme="light"
        tone="check"
        iconName="warning"
        heading={failedCopy.mismatchHeading}
        body={failure.message || failedCopy.mismatchBody(totalText)}
        summaryRows={rows}
        primaryAction={{
          label: failedCopy.payFromWallet,
          onPress: chooseAnother,
        }}
        secondaryAction={{ label: failedCopy.getHelp, onPress: getHelp }}
      />
    );
  }

  const reason = failure?.message || failedCopy.fallbackReason;
  return (
    <ResultScreen
      scheme="light"
      tone="deny"
      iconName="close"
      heading={failedCopy.heading}
      body={`${reason} ${failedCopy.maybeDebited}`}
      summaryRows={rows}
      primaryAction={
        intent.method === "BANK_TRANSFER"
          ? { label: failedCopy.chooseAnother, onPress: chooseAnother }
          : { label: failedCopy.payByTransfer, onPress: payByTransfer }
      }
      secondaryAction={
        intent.method === "BANK_TRANSFER"
          ? { label: failedCopy.getHelp, onPress: getHelp }
          : { label: failedCopy.chooseAnother, onPress: chooseAnother }
      }
      secondaryActionVariant={
        intent.method === "BANK_TRANSFER" ? "text" : "secondary"
      }
      tertiaryAction={
        intent.method === "BANK_TRANSFER"
          ? undefined
          : { label: failedCopy.getHelp, onPress: getHelp }
      }
    >
      {intent.method === "USSD" ? (
        <Banner tone="allow" icon="info">
          <AppText variant="bodySmall">
            <AppText variant="bodySmall" weight="bold">
              {failedCopy.tipLead}
            </AppText>
            {failedCopy.tipBody}
          </AppText>
        </Banner>
      ) : null}
    </ResultScreen>
  );
}

const styles = StyleSheet.create({
  loading: { gap: 16, paddingTop: 24 },
});
