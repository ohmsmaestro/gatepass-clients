import {
  addMonthsToDayKey,
  daysBetweenDayKeys,
  plural,
  todayDayKey,
} from "@gatepass/core";
import type {
  Levy,
  LevyStatus,
  PayChannel,
  SettlementStatus,
} from "@/api/interfaces/levies";
import {
  formatDate,
  formatDayAndMonth,
  formatFullMonthAndYear,
} from "./format";
import type { StatusTone } from "./status";

/** A calendar day of the contract (`YYYY-MM-DD`) at noon in estate time. */
function noonOf(dayKey: string): string {
  return `${dayKey}T12:00:00+01:00`;
}

/** "1 Jan" for a contract day. */
export function formatDayKeyShort(dayKey: string): string {
  return formatDayAndMonth(noonOf(dayKey));
}

/** "15 Jan 2027" for a contract day. */
export function formatDayKeyLong(dayKey: string): string {
  return formatDate(noonOf(dayKey));
}

/** "Today", "Tomorrow" or "28 Dec" ("Next settlement" on 192). */
export function formatUpcomingDay(dayKey: string): string {
  const daysAway = daysBetweenDayKeys(todayDayKey(), dayKey);
  if (daysAway === 0) {
    return "Today";
  }
  return daysAway === 1 ? "Tomorrow" : formatDayKeyShort(dayKey);
}

interface BadgeText {
  label: string;
  tone: StatusTone;
  hasDot: boolean;
}

/** "● Collecting" (amber) / "Complete" (green). */
export function levyStatusBadge(status: LevyStatus): BadgeText {
  if (status === "COMPLETE") {
    return { label: "Complete", tone: "success", hasDot: false };
  }
  if (status === "CANCELLED") {
    return { label: "Cancelled", tone: "neutral", hasDot: false };
  }
  return { label: "Collecting", tone: "warning", hasDot: true };
}

const PAY_CHANNEL_LABELS: Record<PayChannel, string> = {
  TRANSFER: "Transfer",
  USSD: "USSD",
  WALLET: "Wallet",
};

/** "Transfer", "USSD". */
export function payChannelLabel(channel: PayChannel): string {
  return PAY_CHANNEL_LABELS[channel];
}

const SETTLEMENT_BADGES: Record<SettlementStatus, BadgeText> = {
  PENDING: { label: "Scheduled", tone: "info", hasDot: false },
  ON_HOLD: { label: "On hold", tone: "warning", hasDot: false },
  PROCESSING: { label: "On its way", tone: "info", hasDot: true },
  PAID_OUT: { label: "Paid", tone: "success", hasDot: false },
  FAILED: { label: "Failed", tone: "danger", hasDot: false },
  REVERSED: { label: "Reversed", tone: "danger", hasDot: false },
};

const PAY_CHANNEL_WORDS: Record<PayChannel, string> = {
  TRANSFER: "transfer",
  USSD: "USSD",
  WALLET: "wallet",
};

/** The channel inside a sentence: "Service charge · transfer · 1:30 pm". */
export function payChannelWords(channel: PayChannel): string {
  return PAY_CHANNEL_WORDS[channel];
}

export function settlementStatusBadge(status: SettlementStatus): BadgeText {
  return SETTLEMENT_BADGES[status];
}

/** Whole percent of the billed units that have paid; 0 for an empty bill. */
export function percentPaid(unitsPaid: number, unitsBilled: number): number {
  return unitsBilled > 0 ? Math.round((unitsPaid / unitsBilled) * 100) : 0;
}

/** A bill past its due date that some units still owe (PRD 6.11). */
export function isLevyOverdue(
  levy: Pick<Levy, "status" | "dueOn" | "unitsPaid" | "unitsBilled">,
): boolean {
  return (
    levy.status === "COLLECTING" &&
    levy.unitsPaid < levy.unitsBilled &&
    daysBetweenDayKeys(todayDayKey(), levy.dueOn) < 0
  );
}

/** "8 days left", "Due today", "3 days ago". */
export function daysLeftText(daysLeft: number): string {
  if (daysLeft === 0) {
    return "Due today";
  }
  return daysLeft > 0
    ? `${plural(daysLeft, "day")} left`
    : `${plural(-daysLeft, "day")} ago`;
}

/** "8 Jan, 15 Jan, then weekly" from the reminder days of a new bill. */
export function reminderScheduleText(reminderDates: string[]): string {
  const namedDays = reminderDates.slice(0, 2).map(formatDayKeyShort);
  return [...namedDays, "then weekly"].join(", ");
}

/** "All 86 units" → "all 86 units", for the middle of a sentence. */
export function lowerCaseFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export interface MonthOption {
  /** `YYYY-MM`, as the contract's `month` parameter. */
  value: string;
  /** "December 2026". */
  label: string;
}

const MONTHS_OFFERED = 12;

/** This month and the eleven before it, newest first. */
export function recentMonthOptions(): MonthOption[] {
  const firstOfThisMonth = `${todayDayKey().slice(0, 7)}-01`;
  return Array.from({ length: MONTHS_OFFERED }, (_, monthsBack) => {
    const firstOfMonth = addMonthsToDayKey(firstOfThisMonth, -monthsBack);
    return {
      value: firstOfMonth.slice(0, 7),
      label: formatFullMonthAndYear(noonOf(firstOfMonth)),
    };
  });
}
