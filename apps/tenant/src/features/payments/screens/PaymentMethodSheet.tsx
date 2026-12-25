// Not designed (G-10) · the "Pay with" list of 35 · Pay rent (PayRent.dc.html) in a sheet, for electricity
import { formatNaira } from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  Banner,
  BottomSheetPanel,
  Button,
  SkeletonBlock,
  SkeletonGroup,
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
import {
  type PaymentMethod,
  useMoneyStateStore,
} from "../../../state/moneyState";
import { PaymentMethodList } from "../components/PaymentMethodList";
import { useWallet } from "../hooks/useBills";
import { usePaymentRouting } from "../hooks/usePaymentRouting";
import { useStartPayment } from "../hooks/useStartPayment";
import { type MethodCard, defaultMethodOf } from "../model/checkoutView";

const sheetCopy = copy.payments.methodSheet;
const methodCopy = copy.payments.methods;

/**
 * "Pay with" for an electricity purchase (TEN-186): the wallet with its
 * balance, then bank transfer, with the last one used preselected. The
 * wallet asks for the PIN (36); bank transfer starts the purchase and
 * opens 37. One idempotency key for the sheet, so a double tap buys once.
 *
 * USSD is not offered here: the purchase request has no field for the
 * payer's bank, which a USSD code needs.
 */
export function PaymentMethodSheet() {
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"PaymentMethodSheet">();
  const isOnline = useIsOnline();
  const lastUsedMethod = useMoneyStateStore(
    (moneyState) => moneyState.lastPaymentMethod,
  );
  const startPayment = useStartPayment();
  const { openStarted } = usePaymentRouting();
  const { keyFor } = useSubmissionKey();
  const [chosenMethod, setChosenMethod] = useState<PaymentMethod | undefined>(
    undefined,
  );
  const [isWalletRefused, setWalletRefused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const walletQuery = useWallet();

  const totalKobo = params.amountKobo + params.feeKobo;
  const power = { meterId: params.meterId, amountKobo: params.amountKobo };
  const walletBalanceKobo = walletQuery.data?.balanceKobo;
  const isWalletShort =
    isWalletRefused ||
    (walletBalanceKobo !== undefined && walletBalanceKobo < totalKobo);

  const methodCards: MethodCard[] = [
    // The wallet is listed only once its balance is known.
    ...(walletBalanceKobo === undefined
      ? []
      : [
          {
            method: "WALLET" as const,
            label: methodCopy.name.WALLET,
            detail: [
              ...(lastUsedMethod === "WALLET" && !isWalletShort
                ? [methodCopy.lastUsed]
                : []),
              methodCopy.walletBalance(formatNaira(walletBalanceKobo)),
              ...(isWalletShort ? [methodCopy.notEnough] : []),
            ].join(" · "),
            feeKobo: params.feeKobo,
            isDisabled: isWalletShort,
          },
        ]),
    {
      method: "BANK_TRANSFER",
      label: methodCopy.name.BANK_TRANSFER,
      detail: [
        ...(lastUsedMethod === "BANK_TRANSFER" ? [methodCopy.lastUsed] : []),
        methodCopy.accountForThisPayment,
      ].join(" · "),
      feeKobo: params.feeKobo,
      isDisabled: false,
    },
  ];
  const selectedMethod =
    methodCards.find((card) => card.method === chosenMethod && !card.isDisabled)
      ?.method ?? defaultMethodOf(methodCards, lastUsedMethod);

  function pay() {
    if (selectedMethod === undefined) {
      return;
    }
    setNotice(null);
    const idempotencyKey = keyFor({ ...power, method: selectedMethod });
    if (selectedMethod === "WALLET") {
      navigation.replace("PaymentAuth", {
        title: sheetCopy.authTitle,
        totalKobo,
        methodLine: copy.payments.checkout.walletMethodLine(
          formatNaira(walletBalanceKobo ?? 0),
        ),
        method: "WALLET",
        idempotencyKey,
        power,
      });
      return;
    }
    startPayment.mutate(
      { method: selectedMethod, idempotencyKey, power },
      {
        onSuccess: ({ intent, purchaseId }) =>
          openStarted({
            intent,
            method: selectedMethod,
            purchaseId,
            transition: "replace",
          }),
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          if (appError.code === "WALLET_INSUFFICIENT") {
            setWalletRefused(true);
            setChosenMethod(undefined);
            return;
          }
          setNotice(generalErrorMessage(appError));
        },
      },
    );
  }

  return (
    <BottomSheetPanel
      title={sheetCopy.title}
      onClose={() => navigation.goBack()}
      isDismissible={!startPayment.isPending}
    >
      <View style={styles.content}>
        {walletQuery.isPending ? (
          <SkeletonGroup accessibilityLabel={sheetCopy.loadingLabel}>
            <View style={styles.skeleton}>
              <SkeletonBlock height={64} shape="card" />
              <SkeletonBlock height={64} shape="card" />
            </View>
          </SkeletonGroup>
        ) : (
          <PaymentMethodList
            methodCards={methodCards}
            value={selectedMethod}
            onChangeValue={setChosenMethod}
            isDisabled={startPayment.isPending}
          />
        )}
        {notice !== null ? (
          <Banner tone="deny" message={notice} announce="alert" />
        ) : null}
        <Button
          label={
            isOnline
              ? sheetCopy.pay(formatNaira(totalKobo))
              : methodCopy.needsInternet
          }
          disabled={
            !isOnline || walletQuery.isPending || selectedMethod === undefined
          }
          isLoading={startPayment.isPending}
          onPress={pay}
        />
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  skeleton: { gap: 8 },
});
