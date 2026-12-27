import type { Schema } from "@gatepass/api-client";
import {
  addDaysToDayKey,
  formatDayAndDate,
  formatDayAndMonth,
  formatNaira,
  formatTime,
  todayDayKey,
} from "@gatepass/core";
import type { IconName } from "@gatepass/mobile-ui";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../shared/copy/en";

export type SettlementList = Schema<"LandlordSettlementListResponse">;
type Settlement = Schema<"LandlordSettlement">;
type SettlementStatus = Schema<"LandlordSettlementStatus">;

/** What 135 shows before the first payout. */
export const EMPTY_SETTLEMENT_LIST: SettlementList = {
  paidOutKobo: 0,
  next: null,
  items: [],
};

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** The current month in Lagos as `YYYY-MM`. */
export function currentMonth(now: Date = new Date()): string {
  return todayDayKey(now).slice(0, 7);
}

/** A `YYYY-MM` route parameter that is a month up to now; else this month. */
export function monthFromParameter(
  monthParameter: string | undefined,
  now: Date = new Date(),
): string {
  const thisMonth = currentMonth(now);
  if (
    monthParameter === undefined ||
    !MONTH_PATTERN.test(monthParameter) ||
    monthParameter > thisMonth
  ) {
    return thisMonth;
  }
  return monthParameter;
}

/** `2026-12` moved by a number of months: `-1` → `2026-11`. */
export function shiftMonth(month: string, monthCount: number): string {
  const [yearText = "", monthText = ""] = month.split("-");
  const monthPosition = Number(yearText) * 12 + Number(monthText) - 1;
  const shiftedPosition = monthPosition + monthCount;
  const year = Math.floor(shiftedPosition / 12);
  const monthNumber = (shiftedPosition % 12) + 1;
  return `${year}-${String(monthNumber).padStart(2, "0")}`;
}

function monthDate(month: string): Date {
  const [yearText = "", monthText = ""] = month.split("-");
  return new Date(Date.UTC(Number(yearText), Number(monthText) - 1, 1));
}

/** `December` */
export function monthName(month: string): string {
  return new Intl.DateTimeFormat("en-NG", {
    month: "long",
    timeZone: "UTC",
  }).format(monthDate(month));
}

/** `December 2026` */
export function monthAndYear(month: string): string {
  return `${monthName(month)} ${month.slice(0, 4)}`;
}

/** The lime pill: "Next: ₦600,000 tomorrow". */
export function nextPayoutText(
  nextPayout: NonNullable<SettlementList["next"]>,
  now: Date = new Date(),
): string {
  const amount = formatNaira(nextPayout.amountKobo);
  const today = todayDayKey(now);
  if (nextPayout.on <= today) {
    return copy.s135.nextToday(amount);
  }
  if (nextPayout.on === addDaysToDayKey(today, 1)) {
    return copy.s135.nextTomorrow(amount);
  }
  return copy.s135.nextOn(amount, formatDayAndMonth(nextPayout.on));
}

/**
 * What the dark card of 135 says about the month. The platform's `totals`
 * (after reversals and refunds) are used when it sends them; an answer
 * without them falls back to `paidOutKobo` and has no second line.
 */
export interface SettlementMonthSummary {
  paidOutKobo: number;
  /** "Net ₦4,105,000 after reversals · ₦600,000 pending", or `null`. */
  netLine: string | null;
}

export function settlementMonthSummary(
  settlements: SettlementList,
): SettlementMonthSummary {
  const totals = settlements.totals;
  if (totals === undefined) {
    return { paidOutKobo: settlements.paidOutKobo, netLine: null };
  }
  const lineParts = [
    totals.netKobo !== totals.paidOutKobo
      ? copy.s135.netAfterReversals(formatNaira(totals.netKobo))
      : null,
    totals.pendingKobo > 0
      ? copy.s135.pendingTotal(formatNaira(totals.pendingKobo))
      : null,
  ].filter((linePart) => linePart !== null);
  return {
    paidOutKobo: totals.paidOutKobo,
    netLine: lineParts.length > 0 ? lineParts.join(" · ") : null,
  };
}

interface SettlementStatusPresentation {
  tone: StatusTone;
  icon: IconName;
  /** Whether `on` is the day the payout is due, not the day it happened. */
  isUpcoming: boolean;
}

/** SYSTEM_DESIGN section 5.1: green · amber · amber · red · red. */
const STATUS_PRESENTATIONS: Record<
  SettlementStatus,
  SettlementStatusPresentation
> = {
  PAID_OUT: { tone: "allow", icon: "bank", isUpcoming: false },
  PENDING: { tone: "check", icon: "clock", isUpcoming: true },
  PROCESSING: { tone: "check", icon: "clock", isUpcoming: true },
  ON_HOLD: { tone: "check", icon: "clock", isUpcoming: true },
  FAILED: { tone: "deny", icon: "warning", isUpcoming: false },
  REVERSED: { tone: "deny", icon: "warning", isUpcoming: false },
};

export interface SettlementRowModel {
  id: string;
  /** "Rent · Flat 1, Palm Estate", or "Service charge · 4 units". */
  title: string;
  /** "15 Dec", or "Due 17 Dec" for a payout that is still to come. */
  dateText: string;
  /** Signed, as the platform sent it: "₦1,800,000", "−₦75,000". */
  amountText: string;
  statusLabel: string;
  tone: StatusTone;
  icon: IconName;
}

/**
 * `unitCount` is being added to the settlement item by the platform
 * (the backend half of LND-194, additive): the number of distinct units whose payments
 * the payout carries. The generated types do not have it yet, so it is
 * read as an optional field.
 */
type SettlementWithUnitCount = Settlement & { unitCount?: number | null };

/**
 * The title of a payout row (LND-194). A payout that batches the payments
 * of several units reads "{label} · {n} units", with the count the
 * platform sends in `unitCount`. Without that field the platform's label
 * stands alone: `itemCount` counts payment lines (reversals included on
 * older platforms), not units, so it is never shown as a number of units.
 */
export function settlementTitle(settlement: SettlementWithUnitCount): string {
  const unitCount = settlement.unitCount;
  if (
    typeof unitCount !== "number" ||
    !Number.isInteger(unitCount) ||
    unitCount < 2
  ) {
    return settlement.label;
  }
  const unitsText = copy.s135.batchedUnits(unitCount);
  // A label that already ends with the count is not given it twice.
  return settlement.label.endsWith(unitsText)
    ? settlement.label
    : copy.s135.batchedTitle(settlement.label, unitsText);
}

/** One row of "Recent payouts". Rows are not tappable. */
export function settlementRow(settlement: Settlement): SettlementRowModel {
  const presentation = STATUS_PRESENTATIONS[settlement.status];
  const dayAndMonth = formatDayAndMonth(settlement.on);
  return {
    id: settlement.id,
    title: settlementTitle(settlement),
    dateText:
      settlement.status === "ON_HOLD" && settlement.holdUntil !== undefined
        ? // Held after a payout-account change (D-14): says until when.
          copy.s135.heldUntil(
            formatDayAndDate(settlement.holdUntil),
            formatTime(settlement.holdUntil),
          )
        : presentation.isUpcoming
          ? copy.s135.due(dayAndMonth)
          : dayAndMonth,
    amountText: formatNaira(settlement.amountKobo),
    statusLabel: copy.s135.status[settlement.status],
    tone: presentation.tone,
    icon: presentation.icon,
  };
}
