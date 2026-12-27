import type { Schema } from "@gatepass/api-client";
import {
  daysBetweenDayKeys,
  formatDayAndMonth,
  formatMonthAndYear,
  formatNairaCompact,
  percentOf,
  todayDayKey,
} from "@gatepass/core";
import type {
  AppTextTone,
  ProgressSegment,
  ProgressSegmentTone,
} from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";

/** The four rent states of the design, plus vacant for the code tile. */
export type RentStatusKey = "late" | "partPaid" | "due" | "paid";

/** What the rows of 111 and 115 know about a unit's rent this cycle. */
export interface UnitRentFacts {
  status: Schema<"LandlordUnitRentStatus">;
  /** From the platform, when the rent is overdue. */
  daysLate?: number;
  /** `YYYY-MM-DD`. */
  dueOn?: string;
  paidKobo: number;
  amountKobo: number;
  /** `YYYY-MM-DD`. */
  paidUntil?: string;
  confirmedOffApp?: boolean;
}

/** How one unit's rent is written and coloured in a row. */
export interface RentStatusPresentation {
  key: RentStatusKey;
  /** "12 days late", "Part-paid", "Due in 21 days", "Paid". */
  statusText: string;
  statusTone: AppTextTone;
  /** "₦900k of ₦1.8m", "₦1.8m due", "Until Mar 2028", "Cash · confirmed". */
  note: string;
  /** 0 to 100. */
  percentPaid: number;
  barTone: ProgressSegmentTone;
}

const STATUS_KEYS: Record<Schema<"LandlordUnitRentStatus">, RentStatusKey> = {
  PAID: "paid",
  PART_PAID: "partPaid",
  OWING: "late",
  DUE_SOON: "due",
};

function lateText(rentFacts: UnitRentFacts): string {
  const daysLate = rentFacts.daysLate ?? 0;
  return daysLate > 0
    ? copy.rentStatus.daysLate(daysLate)
    : copy.rentStatus.late;
}

function dueText(
  rentFacts: UnitRentFacts,
  dueStyle: "countdown" | "date",
  todayKey: string,
): string {
  if (!rentFacts.dueOn) {
    return copy.rentStatus.due;
  }
  if (dueStyle === "date") {
    return copy.rentStatus.dueOn(formatDayAndMonth(rentFacts.dueOn));
  }
  const daysLeft = daysBetweenDayKeys(todayKey, rentFacts.dueOn);
  return daysLeft > 0
    ? copy.rentStatus.dueInDays(daysLeft)
    : copy.rentStatus.dueToday;
}

/**
 * Status words, note, colour and bar of a unit's rent (SYSTEM_DESIGN
 * section 5.1). 111 counts down to the due date ("Due in 21 days"); 115
 * names it ("Due 6 Jan").
 */
export function rentStatusPresentation(
  rentFacts: UnitRentFacts,
  dueStyle: "countdown" | "date",
  todayKey: string = todayDayKey(),
): RentStatusPresentation {
  const key = STATUS_KEYS[rentFacts.status];
  const percentPaid =
    key === "paid" ? 100 : percentOf(rentFacts.paidKobo, rentFacts.amountKobo);
  const paidOfAmount = copy.rentStatus.paidOfAmount(
    formatNairaCompact(rentFacts.paidKobo),
    formatNairaCompact(rentFacts.amountKobo),
  );
  switch (key) {
    case "late":
      return {
        key,
        statusText: lateText(rentFacts),
        statusTone: "deny",
        note: paidOfAmount,
        percentPaid,
        barTone: "late",
      };
    case "partPaid":
      return {
        key,
        statusText: copy.rentStatus.partPaid,
        statusTone: "check",
        note: paidOfAmount,
        percentPaid,
        barTone: "partPaid",
      };
    case "due":
      return {
        key,
        statusText: dueText(rentFacts, dueStyle, todayKey),
        statusTone: "secondary",
        note: copy.rentStatus.amountDue(
          formatNairaCompact(rentFacts.amountKobo - rentFacts.paidKobo),
        ),
        percentPaid,
        barTone: "track",
      };
    case "paid":
      return {
        key,
        statusText: copy.rentStatus.paid,
        statusTone: "allow",
        note: rentFacts.confirmedOffApp
          ? copy.rentStatus.cashConfirmed
          : rentFacts.paidUntil
            ? copy.rentStatus.paidUntil(formatMonthAndYear(rentFacts.paidUntil))
            : "",
        percentPaid,
        barTone: "accent",
      };
  }
}

/**
 * The three weights of a collections bar, by amount: lime = collected on
 * fully paid units, amber = collected on part-paid units, dark = still
 * outstanding (PRD LND-OQ-13).
 */
export function collectionSegments(
  collectedKobo: number,
  expectedKobo: number,
  unitRents: readonly Pick<UnitRentFacts, "status" | "paidKobo">[],
): ProgressSegment[] {
  const collectedOnPartPaidKobo = Math.min(
    collectedKobo,
    unitRents
      .filter((unitRent) => unitRent.status !== "PAID")
      .reduce((totalKobo, unitRent) => totalKobo + unitRent.paidKobo, 0),
  );
  return [
    { weight: collectedKobo - collectedOnPartPaidKobo, tone: "paid" },
    { weight: collectedOnPartPaidKobo, tone: "partPaid" },
    { weight: Math.max(0, expectedKobo - collectedKobo), tone: "outstanding" },
  ];
}

/**
 * The words for the platform's cycle key. The key is a month (`2026-12`):
 * the dashboard and the property totals count what falls due in that
 * month, so the label names the month, "Dec 2026". A bare year (`2026`)
 * reads "2026/27". `null` when the key has another shape.
 */
export function formatCycleLabel(cycleKey: string): string | null {
  const cycleMatch = /^(\d{4})(?:-(\d{2}))?$/.exec(cycleKey);
  if (!cycleMatch?.[1]) {
    return null;
  }
  if (cycleMatch[2] !== undefined) {
    return formatMonthAndYear(`${cycleMatch[1]}-${cycleMatch[2]}-01`);
  }
  const startYear = Number(cycleMatch[1]);
  const nextYearDigits = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}/${nextYearDigits}`;
}
