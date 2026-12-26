import type { Schema } from "@gatepass/api-client";
import {
  addDaysToDayKey,
  addMonthsToDayKey,
  formatDate,
  formatDayAndMonth,
  formatNaira,
  percentOf,
  todayDayKey,
} from "@gatepass/core";
import type {
  AppTextTone,
  KeyValueRow,
  ProgressSegment,
} from "@gatepass/mobile-ui";
import type { RecordedEntrySnapshot } from "../../../navigation/route-parameters/ledger";
import { copy } from "../../../shared/copy/en";

export type LedgerEntry = Schema<"LandlordLedgerEntry">;
export type LedgerPage = Schema<"LandlordLedgerResponse">;
/** Net of one month of the list: collected, refunded and the difference. */
export type LedgerMonthTotal = NonNullable<LedgerPage["months"]>[number];

/**
 * The month totals of every loaded page. A month that runs over two pages
 * is totalled by the platform on each; the newest page's figure is kept.
 */
export function collectMonthTotals(
  ledgerPages: readonly LedgerPage[],
): LedgerMonthTotal[] {
  const totalsByMonth = new Map<string, LedgerMonthTotal>();
  for (const ledgerPage of ledgerPages) {
    for (const monthTotal of ledgerPage.months ?? []) {
      if (!totalsByMonth.has(monthTotal.month)) {
        totalsByMonth.set(monthTotal.month, monthTotal);
      }
    }
  }
  return [...totalsByMonth.values()];
}

/** The filter chips of 128, as `GET /landlord/ledger?filter` takes them. */
export type LedgerFilter =
  "ALL" | "RENT" | "SERVICE_CHARGE" | "DEPOSITS" | "CASH";

/** The chips in the artboard's order. */
export const LEDGER_FILTER_OPTIONS: readonly {
  value: LedgerFilter;
  label: string;
}[] = [
  { value: "ALL", label: copy.s128.filters.ALL },
  { value: "RENT", label: copy.s128.filters.RENT },
  { value: "SERVICE_CHARGE", label: copy.s128.filters.SERVICE_CHARGE },
  { value: "DEPOSITS", label: copy.s128.filters.DEPOSITS },
  { value: "CASH", label: copy.s128.filters.CASH },
];

/**
 * The ledger before anything is recorded: a zero summary and no entries.
 * Also what the screen shows while the platform has no ledger yet.
 */
export const EMPTY_LEDGER_PAGE: LedgerPage = {
  collectedKobo: 0,
  outstandingKobo: 0,
  awaitingTenantKobo: 0,
  entries: [],
  nextCursor: null,
};

/** The three totals of the cycle, from the newest page. */
export type LedgerSummary = Pick<
  LedgerPage,
  "collectedKobo" | "outstandingKobo" | "awaitingTenantKobo"
>;

/** The summary card's percentage and bar. */
export interface LedgerSummaryPresentation {
  /** Confirmed money only (PRD D-16): collected of collected + outstanding. */
  percentCollected: number;
  /** Lime = collected, amber = awaiting tenant, dark = outstanding. */
  segments: ProgressSegment[];
}

/**
 * Percentage and bar of the cycle summary. Money awaiting the tenant is
 * still outstanding, so its amber part is taken out of the dark part and
 * never counted as collected (SYSTEM_DESIGN section 4.9).
 */
export function presentLedgerSummary(
  summary: LedgerSummary,
): LedgerSummaryPresentation {
  const awaitingKobo = Math.min(
    summary.awaitingTenantKobo,
    summary.outstandingKobo,
  );
  return {
    percentCollected: percentOf(
      summary.collectedKobo,
      summary.collectedKobo + summary.outstandingKobo,
    ),
    segments: [
      { weight: summary.collectedKobo, tone: "paid" },
      { weight: awaitingKobo, tone: "partPaid" },
      { weight: summary.outstandingKobo - awaitingKobo, tone: "outstanding" },
    ],
  };
}

/** The four row icons of 128. */
export type LedgerEntryIconKind = "moneyIn" | "cash" | "house" | "moneyOut";

/** How one ledger entry is written and coloured in its row. */
export interface LedgerEntryPresentation {
  iconKind: LedgerEntryIconKind;
  /** "Rent", "Cash", "Deposit refund". */
  kindLabel: string;
  /** "Rent · Flat 2". */
  title: string;
  /** "Ifeoma Nwosu · transfer · 15 Dec". */
  line: string;
  /** "+₦1,800,000", "−₦250,000"; an owing amount has no sign. */
  amountText: string;
  /** "Settled", "Awaiting tenant", "Paid out", "Owing", "Cash · confirmed". */
  statusText: string;
  statusTone: AppTextTone;
  /** The amber "Disputed" flag is drawn beside the status. */
  isDisputed: boolean;
}

const OFF_APP_METHODS = ["CASH", "TRANSFER", "CHEQUE"] as const;
type OffAppMethod = (typeof OFF_APP_METHODS)[number];

function offAppMethodOf(entry: LedgerEntry): OffAppMethod | null {
  const method = OFF_APP_METHODS.find(
    (offAppMethod) => offAppMethod === entry.method,
  );
  if (method) {
    return method;
  }
  return entry.offAppPaymentId === undefined ? null : "CASH";
}

/** Money that left: a deposit refund or a reversal. */
function isMoneyOut(entry: LedgerEntry): boolean {
  return entry.amountKobo < 0 || entry.status === "PAID_OUT";
}

/**
 * The landlord's own payment of an estate bill (a unit without a tenant,
 * D-18): a negative service-charge or levy line with no tenancy behind it
 * (platform SYSTEM_DESIGN section 18.6).
 */
function isOwnEstatePayment(entry: LedgerEntry): boolean {
  return (
    entry.amountKobo < 0 &&
    entry.tenancyId === undefined &&
    entry.refundedOn === undefined &&
    (entry.kind === "SERVICE_CHARGE" || entry.kind === "LEVY")
  );
}

function isSameName(firstName: string, secondName: string): boolean {
  return (
    firstName.trim().toLowerCase() === secondName.trim().toLowerCase() &&
    firstName.trim().length > 0
  );
}

const STATUS_TONES: Record<LedgerEntry["status"], AppTextTone> = {
  SETTLED: "allow",
  AWAITING_TENANT: "check",
  PAID_OUT: "secondary",
  OWING: "deny",
};

/**
 * Icon, words and colours of a ledger row (TICKETS LND-183, SYSTEM_DESIGN
 * section 5.1). `viewerName` is the signed-in person's full name: an entry
 * they recorded reads "recorded by you", anyone else's "recorded by {name}".
 */
export function presentLedgerEntry(
  entry: LedgerEntry,
  viewerName: string,
): LedgerEntryPresentation {
  const offAppMethod = offAppMethodOf(entry);
  const isOut = isMoneyOut(entry);
  const isEstatePayment = isOwnEstatePayment(entry);
  const dayAndMonth = formatDayAndMonth(entry.date);

  const kindLabel = isEstatePayment
    ? copy.s128.kinds[entry.kind]
    : isOut
      ? entry.kind === "DEPOSIT"
        ? copy.s128.depositRefund
        : copy.s128.refund
      : offAppMethod !== null
        ? copy.s128.offAppKinds[offAppMethod]
        : copy.s128.kinds[entry.kind];

  const iconKind: LedgerEntryIconKind = isEstatePayment
    ? "house"
    : isOut
      ? "moneyOut"
      : offAppMethod !== null
        ? "cash"
        : entry.kind === "SERVICE_CHARGE" || entry.kind === "LEVY"
          ? "house"
          : "moneyIn";

  let lineParts: string[];
  if (isEstatePayment) {
    lineParts = [
      copy.s128.paidToEstate,
      ...(entry.method ? [copy.s128.methodWords[entry.method]] : []),
      dayAndMonth,
    ];
  } else if (isOut) {
    lineParts = [
      entry.tenantName
        ? copy.s128.toTenant(entry.tenantName)
        : copy.s128.toFormerTenant,
      dayAndMonth,
    ];
  } else if (offAppMethod !== null) {
    lineParts = [
      entry.tenantName,
      entry.recordedBy === undefined || isSameName(entry.recordedBy, viewerName)
        ? copy.s128.recordedByYou
        : copy.s128.recordedBy(entry.recordedBy),
      dayAndMonth,
    ];
  } else {
    lineParts = [
      entry.tenantName,
      ...(entry.method ? [copy.s128.methodWords[entry.method]] : []),
      dayAndMonth,
    ];
  }
  // A payment that was later refunded or reversed says when.
  if (entry.refundedOn !== undefined && !isOut) {
    lineParts.push(copy.s128.refundedOn(formatDayAndMonth(entry.refundedOn)));
  }

  const amountText = isOut
    ? formatNaira(-Math.abs(entry.amountKobo))
    : entry.status === "OWING"
      ? formatNaira(entry.amountKobo)
      : formatNaira(entry.amountKobo, { signed: true });

  return {
    iconKind,
    kindLabel,
    title: copy.s128.entryTitle(kindLabel, entry.unit),
    line: lineParts.filter((linePart) => linePart.length > 0).join(" · "),
    amountText,
    statusText:
      entry.status === "SETTLED" && offAppMethod !== null
        ? copy.s128.cashConfirmed
        : copy.s128.statuses[entry.status],
    statusTone: STATUS_TONES[entry.status],
    isDisputed: entry.disputeId !== undefined,
  };
}

/** A month heading or an entry: the flat rows of the virtualised list. */
export type LedgerListItem =
  | {
      type: "month";
      key: string;
      title: string;
      /** "+₦2,775,000": the month's net, when the platform sent it. */
      netText: string | null;
    }
  | {
      type: "entry";
      key: string;
      entry: LedgerEntry;
      /** First and last rows round the corners of the month's card. */
      isFirstInMonth: boolean;
      isLastInMonth: boolean;
    };

const monthTitleFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

/** "December 2026" from `2026-12`. */
function monthTitle(monthKey: string): string {
  const firstDay = new Date(`${monthKey}-01T00:00:00Z`);
  return Number.isNaN(firstDay.getTime())
    ? monthKey
    : monthTitleFormatter.format(firstDay);
}

/**
 * The entries, kept in the platform's order (newest first), with a heading
 * before each new month of `date`. The month's net ("+₦2,775,000") comes
 * from the platform's `months[]`; a month it did not total has none, since
 * the phone never adds money up (ADR-06).
 */
export function buildLedgerListItems(
  entries: readonly LedgerEntry[],
  monthTotals: readonly LedgerMonthTotal[] = [],
): LedgerListItem[] {
  const netKoboByMonth = new Map(
    monthTotals.map((monthTotal) => [monthTotal.month, monthTotal.netKobo]),
  );
  const listItems: LedgerListItem[] = [];
  let currentMonthKey: string | null = null;
  entries.forEach((entry, entryPosition) => {
    const monthKey = entry.date.slice(0, 7);
    const isFirstInMonth = monthKey !== currentMonthKey;
    if (isFirstInMonth) {
      currentMonthKey = monthKey;
      listItems.push({
        type: "month",
        key: `month-${monthKey}-${entryPosition}`,
        title: monthTitle(monthKey),
        netText: netKoboByMonth.has(monthKey)
          ? formatNaira(netKoboByMonth.get(monthKey) ?? 0, { signed: true })
          : null,
      });
    }
    const nextEntry = entries[entryPosition + 1];
    listItems.push({
      type: "entry",
      key: entry.id,
      entry,
      isFirstInMonth,
      isLastInMonth:
        nextEntry === undefined || nextEntry.date.slice(0, 7) !== monthKey,
    });
  });
  return listItems;
}

/** Where a tap on a row leads (TICKETS LND-183, LND-186). */
export type LedgerEntryTarget =
  | { kind: "receipt"; reference: string }
  | {
      kind: "waitingCard";
      offAppPaymentId: string;
      recordedEntry: RecordedEntrySnapshot;
    }
  | { kind: "entrySheet" };

/**
 * A payment with a reference opens its receipt (129); an off-app record the
 * tenant has not answered opens its waiting card (130); everything else,
 * and every disputed row without a receipt, opens the entry sheet.
 */
export function ledgerEntryTarget(entry: LedgerEntry): LedgerEntryTarget {
  if (entry.reference !== undefined) {
    return { kind: "receipt", reference: entry.reference };
  }
  if (
    entry.status === "AWAITING_TENANT" &&
    entry.offAppPaymentId !== undefined &&
    entry.disputeId === undefined
  ) {
    return {
      kind: "waitingCard",
      offAppPaymentId: entry.offAppPaymentId,
      recordedEntry: {
        tenantName: entry.tenantName,
        unitLabel: entry.unit,
        amountKobo: entry.amountKobo,
        method: offAppMethodOf(entry) ?? "CASH",
        receivedOn: entry.date,
      },
    };
  }
  return { kind: "entrySheet" };
}

/**
 * The key/value rows of the entry sheet: "Type", "Unit", "Tenant", "Date",
 * "Amount", "Status" and, where present, "Recorded by". All from the list
 * item; nothing extra is fetched (gap G-07).
 */
export function entrySheetRows(
  entry: LedgerEntry,
  viewerName: string,
): KeyValueRow[] {
  const presentation = presentLedgerEntry(entry, viewerName);
  return [
    { label: copy.s128.entryType, value: presentation.kindLabel },
    { label: copy.s128.entryUnit, value: entry.unit },
    ...(entry.tenantName
      ? [{ label: copy.s128.entryTenant, value: entry.tenantName }]
      : []),
    { label: copy.s128.entryDate, value: formatDate(entry.date) },
    {
      label: copy.s128.entryAmount,
      value: presentation.amountText,
      isNumeric: true,
    },
    {
      label: copy.s128.entryStatus,
      value: presentation.isDisputed
        ? copy.s128.disputed
        : presentation.statusText,
    },
    ...(entry.refundedOn !== undefined
      ? [
          {
            label: copy.s128.entryRefunded,
            value: formatDate(entry.refundedOn),
          },
        ]
      : []),
    ...(entry.recordedBy
      ? [
          {
            label: copy.s128.entryRecordedBy,
            value: isSameName(entry.recordedBy, viewerName)
              ? copy.s128.entryRecordedByYou
              : entry.recordedBy,
          },
        ]
      : []),
  ];
}

/** "No rent entries in 2026/27." under a filter with nothing in it. */
export function filteredEmptyText(
  filter: Exclude<LedgerFilter, "ALL">,
  cycleLabel: string | null,
): string {
  const filterWord = copy.s128.filterWords[filter];
  return cycleLabel === null
    ? copy.s128.filteredEmptyNoCycle(filterWord)
    : copy.s128.filteredEmpty(filterWord, cycleLabel);
}

/**
 * The days a statement of the cycle shown covers. Assumption: a cycle key
 * `2026-12` starts on the first of that month and runs twelve months (the
 * same reading as "2026/27"). Without a cycle: the current month.
 */
export function cycleDateRange(cycleKey: string | null): {
  from: string;
  to: string;
} {
  const monthKey =
    cycleKey !== null && /^\d{4}-\d{2}$/.test(cycleKey) ? cycleKey : null;
  if (monthKey === null) {
    const currentMonthStart = `${todayDayKey().slice(0, 7)}-01`;
    return {
      from: currentMonthStart,
      to: addDaysToDayKey(addMonthsToDayKey(currentMonthStart, 1), -1),
    };
  }
  const from = `${monthKey}-01`;
  return { from, to: addDaysToDayKey(addMonthsToDayKey(from, 12), -1) };
}
