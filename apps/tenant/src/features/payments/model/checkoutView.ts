import {
  addDaysToDayKey,
  formatDate,
  formatNaira,
  parseDayKey,
} from "@gatepass/core";
import { copy } from "../../../copy/en";
import type { PaymentMethod } from "../../../state/moneyState";
import type {
  BillCharge,
  MethodOption,
  RentOption,
  RentOptions,
  UssdBank,
} from "../api/paymentsApi";

/** The order the design lists the ways to pay in. */
const METHOD_ORDER: readonly PaymentMethod[] = [
  "BANK_TRANSFER",
  "USSD",
  "WALLET",
];

export type RentPlan = RentOption["plan"];

/** One line of the breakdown card. */
export interface BreakdownLine {
  chargeId: string;
  label: string;
  amountKobo: number;
}

/** "Rent for 2027": the year the period being paid starts in. */
export function rentYearOf(option: RentOption): string {
  return String(parseDayKey(option.coversFrom)?.year ?? "");
}

/**
 * Whole months from the first covered day to the last:
 * 6 Jan 2027 – 5 Jan 2028 → 12, 15 Jan 2027 – 14 Jul 2027 → 6. The last
 * covered day is the day before the next period starts, so the months are
 * counted to the day after it; a part month at the end is not counted.
 */
export function monthsCovered(option: RentOption): number {
  const firstDay = parseDayKey(option.coversFrom);
  const dayAfterLast = parseDayKey(addDaysToDayKey(option.coversTo, 1));
  if (firstDay === null || dayAfterLast === null) {
    return 0;
  }
  const wholeMonths =
    (dayAfterLast.year - firstDay.year) * 12 +
    (dayAfterLast.month - firstDay.month);
  return Math.max(
    0,
    dayAfterLast.day >= firstDay.day ? wholeMonths : wholeMonths - 1,
  );
}

/** "Rent · 12 months" or "Rent · instalment 1 of 2". */
export function rentLineLabel(option: RentOption): string {
  if (
    option.plan === "INSTALMENT" &&
    option.instalmentNo != null &&
    option.of != null
  ) {
    return copy.payments.checkout.rentInstalmentLine(
      option.instalmentNo,
      option.of,
    );
  }
  return copy.payments.checkout.rentFullLine(monthsCovered(option));
}

/**
 * The grey note under the total: "Covers 6 Jan 2027 – 5 Jan 2028", or
 * "Instalment 1 of 2 · next ₦900,000 on 6 Jul 2027" from the option's
 * `nextInstalmentAmountKobo` and `nextInstalmentDueOn`. The last
 * instalment has neither and names no "next".
 */
export function rentNote(option: RentOption): string {
  if (
    option.plan === "INSTALMENT" &&
    option.instalmentNo != null &&
    option.of != null
  ) {
    return option.nextInstalmentAmountKobo != null &&
      option.nextInstalmentDueOn != null
      ? copy.payments.checkout.instalmentNote(
          option.instalmentNo,
          option.of,
          formatNaira(option.nextInstalmentAmountKobo),
          formatDate(option.nextInstalmentDueOn),
        )
      : copy.payments.checkout.lastInstalmentNote(
          option.instalmentNo,
          option.of,
        );
  }
  return copy.payments.checkout.coversNote(
    formatDate(option.coversFrom),
    formatDate(option.coversTo),
  );
}

/** A bill of the bills hub as a breakdown line; `null` when its amount is hidden. */
export function breakdownLineOf(charge: BillCharge): BreakdownLine | null {
  return charge.amountKobo === undefined
    ? null
    : {
        chargeId: charge.id,
        label: charge.label,
        amountKobo: charge.amountKobo,
      };
}

/** One card of the "Pay with" list. */
export interface MethodCard {
  method: PaymentMethod;
  label: string;
  detail: string;
  feeKobo: number;
  isDisabled: boolean;
}

interface MethodCardInput {
  methods: readonly MethodOption[];
  walletBalanceKobo: number;
  /** What is being paid before the method's fee, in kobo. */
  subtotalKobo: number;
  lastUsedMethod: PaymentMethod | null;
  /** Methods the platform refused during this checkout, with its reason. */
  refusedMethods: Readonly<Partial<Record<PaymentMethod, string>>>;
  /** Methods this checkout cannot offer at all (USSD for electricity). */
  hiddenMethods?: readonly PaymentMethod[];
  /**
   * Whether `methods` were judged by the platform against this subtotal
   * (`GET /tenant/rent?amountKobo=`). Then its `enabled` / `reasonCode`
   * decide the wallet; otherwise the balance is compared here.
   */
  isJudgedForSubtotal?: boolean;
}

/** `reasonCode` of a wallet that does not cover the amount plus its fee. */
const WALLET_INSUFFICIENT_REASON = "WALLET_INSUFFICIENT";

/**
 * The "Pay with" cards from `methods[]`: "Bank transfer" / "Last used ·
 * free · account made for this payment", "USSD" / "Any bank · ₦50 fee · no
 * data needed", "Gatepass wallet" / "₦12,450 balance · not enough". A
 * method the platform switched off shows its reason and cannot be chosen.
 */
export function methodCardsOf({
  methods,
  walletBalanceKobo,
  subtotalKobo,
  lastUsedMethod,
  refusedMethods,
  hiddenMethods = [],
  isJudgedForSubtotal = false,
}: MethodCardInput): MethodCard[] {
  const words = copy.payments.methods;
  return METHOD_ORDER.flatMap((method) => {
    const option = methods.find((candidate) => candidate.method === method);
    if (option === undefined || hiddenMethods.includes(method)) {
      return [];
    }
    const feeText =
      option.feeKobo === 0
        ? words.free
        : words.fee(formatNaira(option.feeKobo));
    const refusal = refusedMethods[method];
    const isWalletShortByBalance =
      walletBalanceKobo <= 0 ||
      walletBalanceKobo < subtotalKobo + option.feeKobo;
    // Asked with the amount, the platform's answer is the judgement
    // (`reasonCode` `WALLET_INSUFFICIENT`). Without it the platform judged
    // the wallet against the dearest plan, while this checkout may be
    // paying other bills: the balance is then compared here.
    const isWalletShort =
      method === "WALLET" &&
      (isJudgedForSubtotal
        ? !option.enabled && option.reasonCode === WALLET_INSUFFICIENT_REASON
        : isWalletShortByBalance);
    const isSwitchedOff =
      method === "WALLET"
        ? isJudgedForSubtotal && !option.enabled && !isWalletShort
        : !option.enabled;
    const isDisabled = isSwitchedOff || refusal !== undefined || isWalletShort;
    const lastUsedPrefix =
      lastUsedMethod === method && !isDisabled ? [words.lastUsed] : [];

    let detailParts: string[];
    if (method === "WALLET") {
      detailParts = [
        words.walletBalance(formatNaira(walletBalanceKobo)),
        ...(isWalletShort ? [words.notEnough] : []),
      ];
    } else if (method === "USSD") {
      detailParts = [words.anyBank, feeText, words.noDataNeeded];
    } else {
      detailParts = [...lastUsedPrefix, feeText, words.accountForThisPayment];
    }
    if (method !== "BANK_TRANSFER" && lastUsedPrefix.length > 0) {
      detailParts = [...lastUsedPrefix, ...detailParts];
    }
    const reason = refusal ?? (isSwitchedOff ? option.reason : undefined);
    return [
      {
        method,
        label: words.name[method],
        detail:
          reason != null && reason !== "" && !isWalletShort
            ? reason
            : detailParts.join(" · "),
        feeKobo: option.feeKobo,
        isDisabled,
      },
    ];
  });
}

/** The method chosen when the checkout opens: the last used one when it can be used, else the first that can. */
export function defaultMethodOf(
  methodCards: readonly MethodCard[],
  lastUsedMethod: PaymentMethod | null,
): PaymentMethod | undefined {
  const usableCards = methodCards.filter((card) => !card.isDisabled);
  return (
    usableCards.find((card) => card.method === lastUsedMethod) ?? usableCards[0]
  )?.method;
}

/**
 * The first plan of each kind the platform offers: full first, then the
 * agreed instalment. On an instalment plan the platform sends every open
 * instalment, oldest first, and no full option; the oldest is the one paid.
 */
export function plansOf(rentOptions: RentOptions): RentOption[] {
  const fullOption = rentOptions.options.find(
    (option) => option.plan === "FULL",
  );
  const instalmentOption = rentOptions.options.find(
    (option) => option.plan === "INSTALMENT",
  );
  return [fullOption, instalmentOption].filter(
    (option) => option !== undefined,
  );
}

/**
 * How the PIN sheet (36) names the bank of a USSD payment: the code the
 * payer dials ("USSD · *737# · fee ₦50 included"), or the bank's name when
 * the platform sends no code.
 */
export function ussdBankLabel(bank: UssdBank): string {
  return bank.ussdCode != null && bank.ussdCode !== ""
    ? bank.ussdCode
    : bank.name;
}
