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
import { traceIdOfPayment } from "../api/paymentsApi";
import { usePaymentIntent } from "../hooks/usePaymentIntent";
import { usePaymentRouting } from "../hooks/usePaymentRouting";
import { useStartPayment } from "../hooks/useStartPayment";
import { moneyOutcomeOf } from "../model/paymentIntentWatch";

const failedCopy = copy.payments.failed;

/**
 * A payment that did not go through: the bank's reason in plain words,
 * what was attempted and the ways on. A USSD failure is steered to bank
 * transfer.
 *
 * Where the money is comes from the payment answer: `notDebited: true`
 * adds the design's "No money left your account." and the status
 * "Failed · not charged"; `notDebited: false` means money did arrive
 * (short, over, late) and is in the wallet, with `receivedKobo` naming how
 * much, and the way on is to pay from the wallet. An answer that says
 * neither keeps the careful sentence of TEN-175.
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
  const moneyOutcome = moneyOutcomeOf(intent);
  const isMismatch = failure?.code === "AMOUNT_MISMATCH";
  const isInWallet = isMismatch || moneyOutcome === "IN_WALLET";
  const totalText = formatNaira(intent.totalKobo);
  // The reference of this attempt at the payments provider: the one to
  // quote to support, also when the payment failed.
  const attemptReference = intent.reference ?? intent.receiptReference;
  const reference = attemptReference ?? intent.id;

  function chooseAnother() {
    if (isPower) {
      navigation.popTo("Power");
    } else {
      navigation.popTo("PayRent");
    }
  }

  function getHelp() {
    navigation.navigate("SupportChat", {
      draft: failedCopy.helpDraft(reference, traceIdOfPayment(params.intentId)),
    });
  }

  function payByTransfer() {
    // The same bills (or the same token) again, by transfer. The bills
    // are named by the payment itself (`charges[]`); an electricity
    // purchase is only known while the app stays open, otherwise the
    // checkout is the way back.
    if (!isOnline) {
      showToast(copy.payments.methods.needsInternet);
      return;
    }
    const rememberedAttempt =
      lastAttempt !== null && lastAttempt.intentId === params.intentId
        ? lastAttempt
        : null;
    const chargeIds =
      intent?.charges !== undefined && intent.charges.length > 0
        ? intent.charges.map((charge) => charge.chargeId)
        : rememberedAttempt?.chargeIds;
    const power = rememberedAttempt?.power;
    if (chargeIds === undefined && power === undefined) {
      chooseAnother();
      return;
    }
    const retry = {
      method: "BANK_TRANSFER" as const,
      ...(chargeIds === undefined ? {} : { chargeIds }),
      ...(power === undefined ? {} : { power }),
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
    ...(attemptReference === undefined
      ? []
      : [
          {
            label: failedCopy.reference,
            value: attemptReference,
            isNumeric: true,
          },
        ]),
    {
      label: failedCopy.status,
      value: isInWallet
        ? failedCopy.mismatchStatus
        : moneyOutcome === "NOT_DEBITED"
          ? failedCopy.statusNotCharged
          : failedCopy.statusFailedUnknown,
      valueTone: isInWallet ? "check" : "deny",
    },
  ];

  if (isInWallet) {
    const receivedKobo = intent.receivedKobo ?? undefined;
    const receivedText =
      receivedKobo === undefined ? undefined : formatNaira(receivedKobo);
    const arrivedDifferent =
      receivedKobo !== undefined && receivedKobo !== intent.totalKobo;
    return (
      <ResultScreen
        scheme="light"
        tone="check"
        iconName="warning"
        heading={
          isMismatch || arrivedDifferent
            ? failedCopy.mismatchHeading
            : failedCopy.inWalletHeading
        }
        body={
          receivedText === undefined
            ? failure?.message || failedCopy.inWalletBody
            : arrivedDifferent
              ? failedCopy.mismatchBody(receivedText, totalText)
              : failedCopy.lateBody(receivedText)
        }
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
      body={`${reason} ${
        moneyOutcome === "NOT_DEBITED"
          ? failedCopy.notDebited
          : failedCopy.maybeDebited
      }`}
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
