import type { Schema } from "@gatepass/api-client";
import {
  formatDate,
  formatDayAndMonth,
  formatMonthAndYear,
  formatNaira,
  formatNairaCompact,
  parseNairaInput,
} from "@gatepass/core";
import type { KeyValueRow } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { Tenancy } from "../api/tenancyApi";

type Terms = Schema<"TenantTerms">;
type Frequency = Terms["frequency"];

type PillTone = "allow" | "check" | "neutral";

/** The pill beside the title of 31: "Co-signed", "Confirmed" or amber "Awaiting your signature". */
export function agreementPill(agreementStatus: Tenancy["agreementStatus"]): {
  tone: PillTone;
  label: string;
} {
  return {
    tone: agreementStatus === "AWAITING_TENANT" ? "check" : "allow",
    label: copy.tenancy.card.agreementStatus[agreementStatus],
  };
}

/** "Landlord · BVN verified" under the landlord's name. */
export function landlordLine(landlord: Tenancy["landlord"]): string {
  if (!landlord.verified) {
    return copy.tenancy.card.landlord;
  }
  return landlord.verifiedBy
    ? copy.tenancy.card.landlordVerifiedBy[landlord.verifiedBy]
    : copy.tenancy.card.landlordVerified;
}

/** How far through the tenancy period the home is, 0 to 100. */
export function periodPercent(period: Tenancy["period"]): number {
  if (period.daysTotal <= 0) {
    return 0;
  }
  return Math.min(
    100,
    Math.max(0, Math.round((period.daysElapsed / period.daysTotal) * 100)),
  );
}

/** The five rows under the hero of 31. */
export function tenancyDetailRows(tenancy: Tenancy): KeyValueRow[] {
  const cardCopy = copy.tenancy.card;
  const { payee } = tenancy;
  return [
    {
      label: cardCopy.tenancyPeriod,
      value: cardCopy.periodRange(
        formatDate(tenancy.period.startsOn),
        formatDate(tenancy.period.endsOn),
      ),
    },
    {
      label: cardCopy.cautionDeposit,
      value: cardCopy.depositHeld(formatNaira(tenancy.deposit.amountKobo)),
    },
    {
      label: cardCopy.serviceCharge,
      value: cardCopy.perQuarter(formatNaira(tenancy.terms.serviceChargeKobo)),
    },
    {
      label: cardCopy.noticePeriod,
      value: cardCopy.months(tenancy.noticePeriodMonths),
    },
    {
      label: cardCopy.paysTo,
      value:
        payee.bankName && payee.last4
          ? cardCopy.payee(payee.bankName, payee.last4, payee.accountName)
          : cardCopy.payeeNotSet,
    },
  ];
}

/** The agreement document of the tenancy, if the landlord added one. */
export function agreementOf(
  tenancy: Tenancy,
): Tenancy["documents"][number] | undefined {
  return tenancy.documents.find((document) => document.type === "AGREEMENT");
}

export interface HistoryRow {
  key: string;
  dateLabel: string;
  title: string;
  chip: { tone: PillTone; label: string } | null;
}

/**
 * The chip of a history row by its `type`. The contract leaves the type
 * codes open, so they are matched by the words they carry; a type that
 * says nothing recognisable gets no chip.
 */
function historyChip(historyType: string): HistoryRow["chip"] {
  const chipCopy = copy.tenancy.card.historyChip;
  const type = historyType.toUpperCase();
  if (type.includes("COUNTER")) {
    return { tone: "neutral", label: chipCopy.COUNTERED };
  }
  if (type.includes("DECLIN") || type.includes("REJECT")) {
    return { tone: "neutral", label: chipCopy.DECLINED };
  }
  if (type.includes("EXPIR")) {
    return { tone: "neutral", label: chipCopy.EXPIRED };
  }
  if (type.includes("PAYOUT") || type.includes("VERIF")) {
    return { tone: "check", label: chipCopy.VERIFIED };
  }
  if (type.includes("CONFIRM") || type.includes("SIGN")) {
    return { tone: "allow", label: chipCopy.CO_SIGNED };
  }
  if (
    type.includes("ACCEPT") ||
    type.includes("TERMS") ||
    type.includes("RENT") ||
    type.includes("SERVICE")
  ) {
    return { tone: "allow", label: chipCopy.ACCEPTED };
  }
  return null;
}

/** "Change history" of 31, newest first. */
export function historyRows(tenancy: Tenancy): HistoryRow[] {
  return [...tenancy.history]
    .sort(
      (earlier, later) => Date.parse(later.at) - Date.parse(earlier.at),
    )
    .map((historyItem, position) => ({
      key: `${historyItem.at}-${position}`,
      dateLabel: formatDate(historyItem.at),
      title: historyItem.summary,
      chip: historyChip(historyItem.type),
    }));
}

export interface ComparisonRow {
  key: string;
  term: string;
  /** The value in force; absent in invite mode, which has one column. */
  now?: string;
  proposed: string;
  isChanged: boolean;
}

function compactRent(terms: Terms): string {
  const amount = formatNairaCompact(terms.rentKobo);
  const termsCopy = copy.tenancy.termsChange;
  switch (terms.frequency) {
    case "YEARLY":
      return termsCopy.rentPerYear(amount);
    case "QUARTERLY":
      return termsCopy.rentPerQuarter(amount);
    case "MONTHLY":
      return termsCopy.rentPerMonth(amount);
  }
}

/**
 * The Period row. A period that is one calendar year reads "2027", as the
 * design writes it; any other (15 Jan 2026 to 14 Jan 2027) names both
 * ends, "Jan 2026 – Jan 2027", because its first year alone is not the
 * period.
 */
function periodLabel(terms: Terms): string {
  const startYear = terms.periodStart.slice(0, 4);
  const isCalendarYear =
    terms.periodStart === `${startYear}-01-01` &&
    terms.periodEnd === `${startYear}-12-31`;
  if (isCalendarYear) {
    return startYear;
  }
  return copy.tenancy.card.periodRange(
    formatMonthAndYear(terms.periodStart),
    formatMonthAndYear(terms.periodEnd),
  );
}

function termValues(terms: Terms): Record<string, string> {
  return {
    rent: compactRent(terms),
    period: periodLabel(terms),
    deposit: formatNaira(terms.depositKobo),
    service: copy.tenancy.termsChange.servicePerQuarter(
      formatNairaCompact(terms.serviceChargeKobo),
    ),
    dueDate: formatDayAndMonth(terms.firstPaymentDue),
  };
}

const TERM_KEYS = ["rent", "period", "deposit", "service", "dueDate"] as const;

/**
 * The rows of the "TERM / NOW / PROPOSED" table of 32: Rent, Period,
 * Deposit, Service, Due date. A row is changed when the two sides read
 * differently. Without `current` (invite mode) only the offered terms are
 * listed.
 */
export function comparisonRows(
  proposed: Terms,
  current?: Terms,
): ComparisonRow[] {
  const proposedValues = termValues(proposed);
  const currentValues = current ? termValues(current) : undefined;
  return TERM_KEYS.map((termKey) => {
    const proposedValue = proposedValues[termKey] ?? "";
    const currentValue = currentValues?.[termKey];
    return {
      key: termKey,
      term: copy.tenancy.termsChange[termKey],
      now: currentValue,
      proposed: proposedValue,
      isChanged: currentValue !== undefined && currentValue !== proposedValue,
    };
  });
}

/** The longest message a counter-offer may carry. */
export const COUNTER_MESSAGE_MAXIMUM_LENGTH = 300;

export type CounterRentCheck =
  | { isValid: true; rentKobo: number }
  | { isValid: false; issue: "required" | "sameAsOffer" };

/**
 * The rent of a counter-offer: digits (commas allowed), above zero and
 * different from the rent on offer.
 */
export function checkCounterRent(
  enteredRent: string,
  offeredRentKobo: number,
): CounterRentCheck {
  const rentKobo = parseNairaInput(enteredRent);
  if (rentKobo === null || rentKobo <= 0) {
    return { isValid: false, issue: "required" };
  }
  if (rentKobo === offeredRentKobo) {
    return { isValid: false, issue: "sameAsOffer" };
  }
  return { isValid: true, rentKobo };
}

/** "₦1,800,000 / year" on 33. */
export function rentPerPeriod(rentKobo: number, frequency: Frequency): string {
  const amount = formatNaira(rentKobo);
  const acceptedCopy = copy.tenancy.termsAccepted;
  switch (frequency) {
    case "YEARLY":
      return acceptedCopy.rentPerYear(amount);
    case "QUARTERLY":
      return acceptedCopy.rentPerQuarter(amount);
    case "MONTHLY":
      return acceptedCopy.rentPerMonth(amount);
  }
}

/** "a year" in "your suggestion of ₦1,720,000 a year". */
export function perPeriodWords(frequency: Frequency): string {
  const acceptedCopy = copy.tenancy.termsAccepted;
  switch (frequency) {
    case "YEARLY":
      return acceptedCopy.aYear;
    case "QUARTERLY":
      return acceptedCopy.aQuarter;
    case "MONTHLY":
      return acceptedCopy.aMonth;
  }
}
