// 35 · Pay rent (PayRent.dc.html)
import { formatNaira } from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  Card,
  EmptyState,
  ErrorState,
  HeaderBar,
  Icon,
  MoneyText,
  Screen,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  ToggleRow,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import {
  type PaymentMethod,
  useMoneyStateStore,
} from "../../../state/moneyState";
import type { RentOptions, UssdBank } from "../api/paymentsApi";
import { PaymentMethodList } from "../components/PaymentMethodList";
import { UssdBankPickerSheet } from "../components/UssdBankPickerSheet";
import { useBills, useRentOptions, useUssdBanks } from "../hooks/useBills";
import { usePaymentRouting } from "../hooks/usePaymentRouting";
import { useStartPayment } from "../hooks/useStartPayment";
import { openCharges } from "../model/billsView";
import {
  type BreakdownLine,
  type RentPlan,
  breakdownLineOf,
  defaultMethodOf,
  methodCardsOf,
  plansOf,
  rentLineLabel,
  rentNote,
  rentYearOf,
  ussdBankLabel,
} from "../model/checkoutView";

const checkoutCopy = copy.payments.checkout;

/**
 * The checkout. Without parameters it pays the rent that is due: full
 * year or the agreed instalment, with the service charge added by a
 * switch. With `chargeIds` that are not just the rent it becomes "Pay
 * bills" (TEN-170, G-08): one line per bill and no plan choice.
 *
 * Bank transfer starts the payment and opens 37; USSD asks for the bank
 * and then the PIN (36); the wallet asks for the PIN. The amount is never
 * typed, and no card details are ever asked for.
 */
export function PayRent() {
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"PayRent">();
  const canPay = useCan("payments.make");
  const rentOptionsQuery = useRentOptions({ isEnabled: canPay });
  const requestedChargeIds = params?.chargeIds;
  const billsQuery = useBills({
    isEnabled: canPay && requestedChargeIds !== undefined,
  });
  const rentOptions = rentOptionsQuery.data;
  const hasRentOptions = rentOptions !== undefined;
  const requestedBillCount = requestedChargeIds?.length;
  useEffect(() => {
    if (hasRentOptions) {
      analytics.track("checkout_viewed", { bill_count: requestedBillCount });
    }
  }, [hasRentOptions, requestedBillCount]);
  const isWaitingForBills =
    requestedChargeIds !== undefined && billsQuery.data === undefined;

  function header(title: string) {
    return <HeaderBar title={title} onBackPress={() => navigation.goBack()} />;
  }

  if (!canPay) {
    return (
      <Screen>
        {header(checkoutCopy.title)}
        <ErrorState title={checkoutCopy.ownerOnly} />
      </Screen>
    );
  }

  if (rentOptions === undefined || isWaitingForBills) {
    const failedQuery = rentOptionsQuery.isError
      ? rentOptionsQuery
      : billsQuery.isError
        ? billsQuery
        : undefined;
    return (
      <Screen contentStyle={styles.content}>
        {header(checkoutCopy.title)}
        {failedQuery ? (
          <LoadFailedState
            title={checkoutCopy.errorTitle}
            error={failedQuery.error}
            onRetryPress={() => void failedQuery.refetch()}
            isRetrying={failedQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={checkoutCopy.loadingLabel}>
            <View style={styles.content}>
              <View style={styles.summary}>
                <SkeletonBlock height={14} width="50%" />
                <SkeletonBlock height={40} width="64%" />
                <SkeletonBlock height={14} width="56%" />
              </View>
              <SkeletonKeyValueCard rowCount={3} />
              <SkeletonBlock height={64} shape="card" />
              <SkeletonBlock height={64} shape="card" />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  if (rentOptions === null) {
    return (
      <Screen contentStyle={styles.content}>
        {header(checkoutCopy.title)}
        <EmptyState
          icon="receipt"
          title={checkoutCopy.nothingToPayTitle}
          body={checkoutCopy.nothingToPayBody}
        />
      </Screen>
    );
  }

  const openBillLines = (billsQuery.data ? openCharges(billsQuery.data) : [])
    .filter((charge) => requestedChargeIds?.includes(charge.id) ?? false)
    .map(breakdownLineOf)
    .filter((line) => line !== null);

  return (
    <Checkout
      rentOptions={rentOptions}
      requestedChargeIds={requestedChargeIds}
      billLines={openBillLines}
      onRefresh={() => {
        void rentOptionsQuery.refetch();
        if (requestedChargeIds !== undefined) {
          void billsQuery.refetch();
        }
      }}
    />
  );
}

interface CheckoutProps {
  rentOptions: RentOptions;
  requestedChargeIds: readonly string[] | undefined;
  /** The requested bills that are still open, for the "Pay bills" variant. */
  billLines: readonly BreakdownLine[];
  onRefresh: () => void;
}

function Checkout({
  rentOptions,
  requestedChargeIds,
  billLines,
  onRefresh,
}: CheckoutProps) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const tenantContext = useTenantContext();
  const lastUsedMethod = useMoneyStateStore(
    (moneyState) => moneyState.lastPaymentMethod,
  );
  const lastUssdBank = useMoneyStateStore(
    (moneyState) => moneyState.lastUssdBank,
  );
  const startPayment = useStartPayment();
  const { openStarted } = usePaymentRouting();
  const { keyFor } = useSubmissionKey();

  const plans = plansOf(rentOptions);
  const serviceCharge = rentOptions.serviceChargeDue;
  const rentChargeIds = plans.map((plan) => plan.chargeId);
  // The rent checkout of the design, unless bills other than the rent and
  // its service charge were asked for.
  const isRentCheckout =
    plans.length > 0 &&
    (requestedChargeIds === undefined ||
      (requestedChargeIds.some((chargeId) =>
        rentChargeIds.includes(chargeId),
      ) &&
        requestedChargeIds.every(
          (chargeId) =>
            rentChargeIds.includes(chargeId) ||
            chargeId === serviceCharge?.chargeId,
        )));

  const requestedPlan = plans.find((plan) =>
    requestedChargeIds?.includes(plan.chargeId),
  )?.plan;
  const [chosenPlan, setChosenPlan] = useState<RentPlan>(
    requestedPlan ?? plans[0]?.plan ?? "FULL",
  );
  const [isServiceChargeAdded, setServiceChargeAdded] = useState(
    requestedChargeIds === undefined ||
      serviceCharge === undefined ||
      requestedChargeIds.includes(serviceCharge.chargeId),
  );
  const [chosenMethod, setChosenMethod] = useState<PaymentMethod | undefined>(
    undefined,
  );
  const [refusedMethods, setRefusedMethods] = useState<
    Partial<Record<PaymentMethod, string>>
  >({});
  const [isBankSheetOpen, setBankSheetOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const ussdBanksQuery = useUssdBanks({ isEnabled: isBankSheetOpen });

  const rentOption =
    plans.find((plan) => plan.plan === chosenPlan) ?? plans[0];

  const lines: BreakdownLine[] = useMemo(() => {
    if (isRentCheckout && rentOption !== undefined) {
      return [
        {
          chargeId: rentOption.chargeId,
          label: rentLineLabel(rentOption),
          amountKobo: rentOption.amountKobo,
        },
        ...(serviceCharge !== undefined && isServiceChargeAdded
          ? [
              {
                chargeId: serviceCharge.chargeId,
                label: serviceCharge.label,
                amountKobo: serviceCharge.amountKobo,
              },
            ]
          : []),
      ];
    }
    if (requestedChargeIds === undefined && serviceCharge !== undefined) {
      // No rent is due, only the service charge.
      return [
        {
          chargeId: serviceCharge.chargeId,
          label: serviceCharge.label,
          amountKobo: serviceCharge.amountKobo,
        },
      ];
    }
    return [...billLines];
  }, [
    billLines,
    isRentCheckout,
    isServiceChargeAdded,
    rentOption,
    requestedChargeIds,
    serviceCharge,
  ]);

  const subtotalKobo = lines.reduce(
    (totalKobo, line) => totalKobo + line.amountKobo,
    0,
  );
  // The ways to pay, judged by the platform against what this checkout
  // adds up to (rent with or without the service charge, or other bills).
  // Until that answer is in, the plain one is used with the balance check.
  const judgedOptionsQuery = useRentOptions({
    amountKobo: subtotalKobo,
    isEnabled: subtotalKobo > 0,
  });
  const judgedOptions = judgedOptionsQuery.data ?? undefined;
  const methodCards = methodCardsOf({
    methods: judgedOptions?.methods ?? rentOptions.methods,
    walletBalanceKobo:
      judgedOptions?.walletBalanceKobo ?? rentOptions.walletBalanceKobo,
    isJudgedForSubtotal: judgedOptions !== undefined,
    subtotalKobo,
    lastUsedMethod,
    refusedMethods,
  });
  const selectedCard =
    methodCards.find(
      (card) => card.method === chosenMethod && !card.isDisabled,
    ) ??
    methodCards.find(
      (card) => card.method === defaultMethodOf(methodCards, lastUsedMethod),
    );
  const feeKobo = selectedCard?.feeKobo ?? 0;
  const totalKobo = subtotalKobo + feeKobo;
  const chargeIds = lines.map((line) => line.chargeId);

  // A new look at what is due clears what the platform refused before.
  useEffect(() => {
    setRefusedMethods({});
  }, [rentOptions]);

  const title = isRentCheckout ? checkoutCopy.title : checkoutCopy.billsTitle;
  const unitLabel = tenantContext?.unitLabel ?? "";

  if (lines.length === 0) {
    return (
      <Screen contentStyle={styles.content}>
        <HeaderBar title={title} onBackPress={() => navigation.goBack()} />
        <EmptyState
          icon="receipt"
          title={checkoutCopy.nothingToPayTitle}
          body={checkoutCopy.nothingToPayBody}
        />
      </Screen>
    );
  }

  function refuse(thrownValue: unknown, method: PaymentMethod) {
    const appError = toAppError(thrownValue);
    switch (appError.code) {
      case "CHARGE_NOT_PAYABLE":
        showToast(checkoutCopy.notPayable);
        onRefresh();
        return;
      case "PAYMENT_METHOD_UNAVAILABLE":
        setRefusedMethods((currentRefusals) => ({
          ...currentRefusals,
          [method]: appError.message || checkoutCopy.methodUnavailable,
        }));
        setChosenMethod(undefined);
        return;
      case "WALLET_INSUFFICIENT":
        setNotice(checkoutCopy.walletShort);
        onRefresh();
        return;
      default:
        setNotice(generalErrorMessage(appError));
    }
  }

  function openPinSheet(method: "USSD" | "WALLET", ussdBank?: UssdBank) {
    const payeeTitle = isRentCheckout
      ? checkoutCopy.authTitle(rentOptions.payee.name)
      : checkoutCopy.authTitleBills;
    const methodLine =
      method === "WALLET"
        ? checkoutCopy.walletMethodLine(
            formatNaira(rentOptions.walletBalanceKobo),
          )
        : feeKobo > 0
          ? checkoutCopy.ussdMethodLine(
              ussdBank ? ussdBankLabel(ussdBank) : "",
              formatNaira(feeKobo),
            )
          : checkoutCopy.ussdMethodLineFree(
              ussdBank ? ussdBankLabel(ussdBank) : "",
            );
    navigation.navigate("PaymentAuth", {
      title: payeeTitle,
      totalKobo,
      methodLine,
      method,
      idempotencyKey: keyFor({ chargeIds, method, bank: ussdBank?.code }),
      chargeIds,
      ...(ussdBank === undefined ? {} : { ussdBankCode: ussdBank.code }),
    });
  }

  function pay() {
    if (selectedCard === undefined) {
      return;
    }
    setNotice(null);
    const { method } = selectedCard;
    if (method === "USSD") {
      setBankSheetOpen(true);
      return;
    }
    if (method === "WALLET") {
      openPinSheet("WALLET");
      return;
    }
    startPayment.mutate(
      {
        method,
        chargeIds,
        idempotencyKey: keyFor({ chargeIds, method }),
      },
      {
        onSuccess: ({ intent }) =>
          openStarted({ intent, method, transition: "push" }),
        onError: (thrownValue) => refuse(thrownValue, method),
      },
    );
  }

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          <Button
            label={
              isOnline
                ? checkoutCopy.pay(formatNaira(totalKobo))
                : copy.payments.methods.needsInternet
            }
            leadingIcon={
              <Icon name="lock" size={18} color={theme.colors.actionText} />
            }
            disabled={!isOnline || selectedCard === undefined}
            isLoading={startPayment.isPending}
            onPress={pay}
          />
          <AppText variant="meta" tone="secondary" align="center">
            {isRentCheckout
              ? checkoutCopy.settlesTo(
                  rentOptions.payee.name,
                  rentOptions.payee.bankMasked,
                )
              : checkoutCopy.settlesToEach}
          </AppText>
        </View>
      }
    >
      <HeaderBar title={title} onBackPress={() => navigation.goBack()} />

      <View style={styles.summary}>
        <AppText variant="bodySmall" tone="secondary" align="center">
          {isRentCheckout && rentOption !== undefined
            ? checkoutCopy.summary(unitLabel, rentYearOf(rentOption))
            : checkoutCopy.billsSummary(unitLabel, lines.length)}
        </AppText>
        <MoneyText
          amountKobo={totalKobo}
          dimension="hero"
          accessibilityLiveRegion="polite"
        />
        {isRentCheckout && rentOption !== undefined ? (
          <AppText variant="bodySmall" tone="secondary" align="center">
            {rentNote(rentOption)}
          </AppText>
        ) : null}
      </View>

      {isRentCheckout && plans.length > 1 ? (
        <SegmentedControl
          accessibilityLabel={checkoutCopy.amountLabel}
          options={plans.map((plan) => ({
            value: plan.plan,
            label: checkoutCopy.plan[plan.plan],
          }))}
          value={chosenPlan}
          onChangeValue={setChosenPlan}
          isDisabled={startPayment.isPending}
        />
      ) : null}

      <Card style={styles.breakdown}>
        {(isRentCheckout ? lines.slice(0, 1) : lines).map(
          (line, linePosition) => (
            <BreakdownRow
              key={line.chargeId}
              label={line.label}
              value={formatNaira(line.amountKobo)}
              hasDivider={linePosition > 0}
            />
          ),
        )}
        {isRentCheckout && serviceCharge !== undefined ? (
          <View
            style={[styles.divided, { borderTopColor: theme.colors.hairline }]}
          >
            <ToggleRow
              title={checkoutCopy.addServiceCharge(serviceCharge.label)}
              detail={
                isServiceChargeAdded
                  ? formatNaira(serviceCharge.amountKobo)
                  : checkoutCopy.serviceChargeOff
              }
              isOn={isServiceChargeAdded}
              onChangeOn={setServiceChargeAdded}
              isDisabled={startPayment.isPending}
            />
          </View>
        ) : null}
        <BreakdownRow
          label={checkoutCopy.processingFee}
          value={feeKobo === 0 ? checkoutCopy.feeFree : formatNaira(feeKobo)}
          isValueGreen={feeKobo === 0}
          hasDivider
        />
      </Card>

      {notice !== null ? (
        <Banner tone="deny" message={notice} announce="alert" />
      ) : null}

      <View style={styles.methods}>
        <AppText variant="label" tone="label">
          {checkoutCopy.payWith}
        </AppText>
        {methodCards.length === 0 ? (
          <Banner tone="check" message={checkoutCopy.noMethod} />
        ) : (
          <PaymentMethodList
            methodCards={methodCards}
            value={selectedCard?.method}
            onChangeValue={setChosenMethod}
            isDisabled={startPayment.isPending}
          />
        )}
      </View>

      <UssdBankPickerSheet
        isOpen={isBankSheetOpen}
        onClose={() => setBankSheetOpen(false)}
        banks={ussdBanksQuery.data ?? []}
        isLoading={ussdBanksQuery.isPending}
        selectedBankCode={lastUssdBank?.code}
        onSelect={(bank) => {
          setBankSheetOpen(false);
          openPinSheet("USSD", bank);
        }}
      />
    </Screen>
  );
}

interface BreakdownRowProps {
  label: string;
  value: string;
  isValueGreen?: boolean;
  hasDivider: boolean;
}

function BreakdownRow({
  label,
  value,
  isValueGreen = false,
  hasDivider,
}: BreakdownRowProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[
        styles.breakdownRow,
        hasDivider
          ? { borderTopWidth: 1, borderTopColor: theme.colors.hairline }
          : null,
      ]}
    >
      <AppText variant="bodySmall" tone="secondary">
        {label}
      </AppText>
      <AppText
        variant="bodySmall"
        weight="semiBold"
        tone={isValueGreen ? "allow" : "primary"}
        style={{
          fontFamily: theme.fonts.numeric.semiBold,
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  summary: { alignItems: "center", gap: 6, paddingVertical: 8 },
  breakdown: { paddingVertical: 4 },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 12,
  },
  divided: { borderTopWidth: 1 },
  methods: { gap: 10 },
  footer: { gap: 8 },
});
