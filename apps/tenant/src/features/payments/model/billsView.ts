import {
  addDaysToDayKey,
  daysBetweenDayKeys,
  formatDayAndMonth,
} from "@gatepass/core";
import type { IconName } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { BillCharge, Bills } from "../api/paymentsApi";

/** A bill counts as "due soon" (amber) from this many days before its date. */
const DUE_SOON_DAYS = 7;
/** The hero adds up the bills that fall due within this many days. */
const HERO_WINDOW_DAYS = 30;

export type DueTone = "neutral" | "check" | "deny";

export interface DueLabel {
  text: string;
  tone: DueTone;
}

/** The bills that can still be paid. */
export function openCharges(bills: Bills): BillCharge[] {
  return bills.charges.filter(
    (charge) => charge.status === "OPEN" || charge.status === "PART_PAID",
  );
}

/** "Due 6 Jan" in grey, amber within a week, red "Overdue" once the day has passed. */
export function dueLabelOf(dueOn: string, todayKey: string): DueLabel {
  const daysLeft = daysBetweenDayKeys(todayKey, dueOn);
  if (daysLeft < 0) {
    return { text: copy.payments.bills.overdue, tone: "deny" };
  }
  return {
    text: copy.payments.bills.due(formatDayAndMonth(dueOn)),
    tone: daysLeft <= DUE_SOON_DAYS ? "check" : "neutral",
  };
}

export interface BillsHero {
  /** `undefined` for a household member, who sees no amounts. */
  totalKobo: number | undefined;
  /** The bills behind the total: those "Pay all bills" pays. */
  charges: BillCharge[];
  /** `YYYY-MM-DD` of the earliest of them. */
  nextDueOn: string | undefined;
}

/**
 * "Due in the next 30 days": every open bill that falls due in the window
 * or is already overdue. The platform's `totalDueKobo` is used when it
 * sends one; otherwise the amounts are added up here.
 */
export function billsHeroOf(bills: Bills, todayKey: string): BillsHero {
  const windowEndKey = addDaysToDayKey(todayKey, HERO_WINDOW_DAYS);
  const charges = openCharges(bills)
    .filter((charge) => charge.dueOn <= windowEndKey)
    .sort((first, second) => first.dueOn.localeCompare(second.dueOn));
  const hasEveryAmount = charges.every(
    (charge) => charge.amountKobo !== undefined,
  );
  const addedUpKobo = charges.reduce(
    (totalKobo, charge) => totalKobo + (charge.amountKobo ?? 0),
    0,
  );
  return {
    totalKobo: bills.totalDueKobo ?? (hasEveryAmount ? addedUpKobo : undefined),
    charges,
    nextDueOn: charges[0]?.dueOn,
  };
}

/** The icon tile of a bill row. */
export function billIconName(kind: BillCharge["kind"]): IconName {
  switch (kind) {
    case "RENT":
      return "home";
    case "DEPOSIT":
      return "shieldCheck";
    case "SERVICE_CHARGE":
      return "building";
    case "AGENCY_FEE":
    case "LEGAL_FEE":
      return "document";
    case "LEVY":
      return "receipt";
  }
}
