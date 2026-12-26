import { formatDayAndMonth, lagosDayKey } from "@gatepass/core";
import type { IconName } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type {
  PaymentHistoryItem,
  PaymentHistoryKind,
} from "../api/paymentsApi";

export type HistoryFilter = "ALL" | PaymentHistoryKind;

export const HISTORY_FILTERS: readonly HistoryFilter[] = [
  "ALL",
  "RENT",
  "SERVICE_CHARGE",
  "ELECTRICITY",
];

/** The filter as the `kind` query parameter; "All" sends none. */
export function kindOfFilter(
  filter: HistoryFilter,
): PaymentHistoryKind | undefined {
  return filter === "ALL" ? undefined : filter;
}

/** What a row was paid for; `OTHER` is a deposit or a fee. */
export type HistoryItemKind = NonNullable<PaymentHistoryItem["kind"]>;

/**
 * What a row is about: the item's own `kind`. An answer without it (an
 * older platform) falls back to the chosen filter, which the platform
 * applied to the list.
 */
export function kindOfItem(
  item: PaymentHistoryItem,
  filter: HistoryFilter,
): HistoryItemKind | undefined {
  if (item.kind !== undefined) {
    return item.kind;
  }
  return filter === "ALL" ? undefined : filter;
}

export function historyIconName(kind: HistoryItemKind | undefined): IconName {
  switch (kind) {
    case "ELECTRICITY":
      return "bolt";
    case "RENT":
      return "home";
    case "SERVICE_CHARGE":
      return "building";
    case "OTHER":
    case undefined:
      return "receipt";
  }
}

export type HistoryStatusTone = "allow" | "check" | "deny" | "refunded" | "neutral";

export interface HistoryStatus {
  text: string;
  tone: HistoryStatusTone;
  /** The money has not arrived or the token is not out yet. */
  isPending: boolean;
}

const OFF_APP_METHODS: ReadonlySet<string> = new Set([
  "CASH",
  "TRANSFER",
  "CHEQUE",
]);

/**
 * The right-hand status of a row: "Successful" green, "Pending" amber,
 * "Refunded" blue, "Cash · confirmed" neutral for a payment the landlord
 * recorded. `status` is the payment's or, for electricity, the purchase's.
 */
export function historyStatusOf(item: PaymentHistoryItem): HistoryStatus {
  const words = copy.payments.history.status;
  if (OFF_APP_METHODS.has(item.method)) {
    return {
      text: words.offApp(copy.payments.methods.offAppName[item.method]),
      tone: "neutral",
      isPending: false,
    };
  }
  switch (item.status) {
    case "SUCCESSFUL":
    case "SUCCEEDED":
    case "DELIVERED":
      return { text: words.successful, tone: "allow", isPending: false };
    case "REFUNDED":
      return { text: words.refunded, tone: "refunded", isPending: false };
    case "REVERSED":
      return { text: words.reversed, tone: "refunded", isPending: false };
    case "FAILED":
      return { text: words.failed, tone: "deny", isPending: false };
    default:
      // AWAITING_PAYMENT, PROCESSING, VENDING, RETRYING and anything newer.
      return { text: words.pending, tone: "check", isPending: true };
  }
}

/**
 * The grey line: "15 Dec · 98.4 kWh", "2 Oct · Palm Estate RA". The words
 * after the day are the item's `detail`; a row without one names how it
 * was paid ("15 Dec · Bank transfer").
 */
export function historySubtitleOf(item: PaymentHistoryItem): string {
  const detail = item.detail?.trim();
  return copy.payments.history.rowSubtitle(
    formatDayAndMonth(item.at),
    detail ? detail : copy.payments.methods.shortName[item.method],
  );
}

export interface HistoryYearGroup {
  year: string;
  items: PaymentHistoryItem[];
}

/** Rows grouped under their year (Lagos time), newest year first, in the order received. */
export function groupByYear(
  items: readonly PaymentHistoryItem[],
): HistoryYearGroup[] {
  const groups: HistoryYearGroup[] = [];
  for (const item of items) {
    const year = lagosDayKey(item.at).slice(0, 4);
    const lastGroup = groups[groups.length - 1];
    if (lastGroup !== undefined && lastGroup.year === year) {
      lastGroup.items.push(item);
    } else {
      groups.push({ year, items: [item] });
    }
  }
  return groups;
}
