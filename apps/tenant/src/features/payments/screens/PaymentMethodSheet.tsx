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
import { UssdBankPickerSheet } from "../components/UssdBankPickerSheet";
import { useRentOptions, useUssdBanks, useWallet } from "../hooks/useBills";
import { usePaymentRouting } from "../hooks/usePaymentRouting";
import { useStartPayment } from "../hooks/useStartPayment";
import type { UssdBank } from "../api/paymentsApi";
import {
  type MethodCard,
  defaultMethodOf,
  ussdBankLabel,
} from "../model/checkoutView";

const sheetCopy = copy.payments.methodSheet;
const methodCopy = copy.payments.methods;

/**
 * "Pay with" for an electricity purchase (TEN-186): the wallet with its
 * balance, bank transfer and USSD, with the last one used preselected.
 * The wallet and USSD ask for the PIN (36), USSD after the payer's bank
 * is chosen; bank transfer starts the purchase and opens 37. One
 * idempotency key for the sheet, so a double tap buys once.
 *
 * USSD carries the fee of the checkout (`GET /tenant/rent` `methods[]`)
 * on top of the purchase's own fee; it is offered once that fee is known.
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
  const rentOptionsQuery = useRentOptions();
  const lastUssdBank = useMoneyStateStore(
    (moneyState) => moneyState.lastUssdBank,
  );
  const [isBankSheetOpen, setBankSheetOpen] = useState(false);
  const ussdBanksQuery = useUssdBanks({ isEnabled: isBankSheetOpen });
  const ussdOption = rentOptionsQuery.data?.methods.find(
    (methodOption) => methodOption.method === "USSD",
  );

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
    // USSD is listed once the platform has named its fee.
    ...(ussdOption === undefined
      ? []
      : [
          {
            method: "USSD" as const,
            label: methodCopy.name.USSD,
            detail:
              !ussdOption.enabled && ussdOption.reason
                ? ussdOption.reason
                : [
                    ...(lastUsedMethod === "USSD" && ussdOption.enabled
                      ? [methodCopy.lastUsed]
                      : []),
                    methodCopy.anyBank,
                    ussdOption.feeKobo === 0
                      ? methodCopy.free
                      : methodCopy.fee(formatNaira(ussdOption.feeKobo)),
                    methodCopy.noDataNeeded,
                  ].join(" · "),
            feeKobo: params.feeKobo + ussdOption.feeKobo,
            isDisabled: !ussdOption.enabled,
          },
        ]),
  ];
  const selectedMethod =
    methodCards.find((card) => card.method === chosenMethod && !card.isDisabled)
      ?.method ?? defaultMethodOf(methodCards, lastUsedMethod);

  // What the chosen way costs in all: USSD adds its own fee.
  const selectedTotalKobo =
    params.amountKobo +
    (methodCards.find((card) => card.method === selectedMethod)?.feeKobo ??
      params.feeKobo);

  function payByUssd(bank: UssdBank) {
    const ussdFeeKobo = ussdOption?.feeKobo ?? 0;
    const bankLabel = ussdBankLabel(bank);
    navigation.replace("PaymentAuth", {
      title: sheetCopy.authTitle,
      totalKobo: totalKobo + ussdFeeKobo,
      methodLine:
        ussdFeeKobo > 0
          ? copy.payments.checkout.ussdMethodLine(
              bankLabel,
              formatNaira(ussdFeeKobo),
            )
          : copy.payments.checkout.ussdMethodLineFree(bankLabel),
      method: "USSD",
      idempotencyKey: keyFor({ ...power, method: "USSD", bank: bank.code }),
      ussdBankCode: bank.code,
      power,
    });
  }

  function pay() {
    if (selectedMethod === undefined) {
      return;
    }
    setNotice(null);
    if (selectedMethod === "USSD") {
      setBankSheetOpen(true);
      return;
    }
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
              ? sheetCopy.pay(formatNaira(selectedTotalKobo))
              : methodCopy.needsInternet
          }
          disabled={
            !isOnline || walletQuery.isPending || selectedMethod === undefined
          }
          isLoading={startPayment.isPending}
          onPress={pay}
        />
      </View>
      <UssdBankPickerSheet
        isOpen={isBankSheetOpen}
        onClose={() => setBankSheetOpen(false)}
        banks={ussdBanksQuery.data ?? []}
        isLoading={ussdBanksQuery.isPending}
        selectedBankCode={lastUssdBank?.code}
        onSelect={(bank) => {
          setBankSheetOpen(false);
          payByUssd(bank);
        }}
      />
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  skeleton: { gap: 8 },
});
