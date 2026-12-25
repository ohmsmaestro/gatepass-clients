import type { Schema } from "@gatepass/api-client";
import {
  daysBetweenDayKeys,
  formatRelativeDay,
  lagosDayKey,
  percentOf,
  todayDayKey,
} from "@gatepass/core";
import { copy } from "../../../shared/copy/en";

type UnitDetail = Schema<"LandlordUnitDetail">;
type UnitPayment = Schema<"LandlordUnitPayment">;

/**
 * What 118 shows for a unit:
 * `occupied` a running tenancy; `ending` notice served, moving out;
 * `invited` an invite is out and not accepted yet; `vacant` ready to let;
 * `vacantWithoutTerms` no rent or details saved yet.
 */
export type UnitDetailVariant =
  "occupied" | "ending" | "invited" | "vacant" | "vacantWithoutTerms";

/** Which of the five views of 118 a unit gets. */
export function unitDetailVariant(unit: UnitDetail): UnitDetailVariant {
  const tenancyStatus = unit.tenancy?.status;
  if (tenancyStatus === "ENDING") {
    return "ending";
  }
  if (tenancyStatus === "ACTIVE") {
    return "occupied";
  }
  if (tenancyStatus === "INVITED" || unit.invitePending === true) {
    return "invited";
  }
  if (unit.occupancy === "OCCUPIED" && unit.tenant) {
    return "occupied";
  }
  return unit.listing?.rentKobo === undefined ? "vacantWithoutTerms" : "vacant";
}

/** The name the landlord gave the unit, otherwise the estate's label. */
export function unitDisplayName(unit: UnitDetail): string {
  return unit.displayName || unit.listing?.displayName || unit.label;
}

/** "Tunde Bakare" → "TB", for the avatar. */
export function initialsOf(fullName: string): string {
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstInitial = nameParts[0]?.charAt(0) ?? "";
  const lastInitial =
    nameParts.length > 1
      ? (nameParts[nameParts.length - 1]?.charAt(0) ?? "")
      : "";
  return `${firstInitial}${lastInitial}`.toUpperCase();
}

/** The digits `wa.me` wants: `+2348030000000` → `2348030000000`. */
export function whatsAppNumber(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** The rent hero of an occupied unit, decided from the oldest unpaid charge. */
export type RentHeroState =
  | {
      kind: "late";
      charge: UnitPayment;
      daysLate: number;
      percentPaid: number;
    }
  | { kind: "partPaid"; charge: UnitPayment; percentPaid: number }
  | { kind: "due"; charge: UnitPayment; daysUntilDue: number }
  | { kind: "paid" };

function isUnpaid(payment: UnitPayment): boolean {
  return payment.status === "OPEN" || payment.status === "PART_PAID";
}

/**
 * Late when the oldest unpaid charge is past its due date; otherwise
 * part-paid or due; paid when nothing is open.
 */
export function rentHeroState(
  unit: UnitDetail,
  todayKey: string = todayDayKey(),
): RentHeroState {
  const oldestUnpaidCharge = [...(unit.payments ?? [])]
    .filter(isUnpaid)
    .sort((firstCharge, secondCharge) =>
      firstCharge.dueOn.localeCompare(secondCharge.dueOn),
    )[0];
  if (!oldestUnpaidCharge) {
    return { kind: "paid" };
  }
  const percentPaid = percentOf(
    oldestUnpaidCharge.paidKobo,
    oldestUnpaidCharge.amountKobo,
  );
  const daysPastDue = daysBetweenDayKeys(oldestUnpaidCharge.dueOn, todayKey);
  if (daysPastDue > 0) {
    return {
      kind: "late",
      charge: oldestUnpaidCharge,
      // The platform counts the days; the due date only stands in for a
      // caller the platform sends no rent block.
      daysLate: unit.rent?.daysLate ?? daysPastDue,
      percentPaid,
    };
  }
  if (oldestUnpaidCharge.status === "PART_PAID") {
    return { kind: "partPaid", charge: oldestUnpaidCharge, percentPaid };
  }
  return {
    kind: "due",
    charge: oldestUnpaidCharge,
    daysUntilDue: -daysPastDue,
  };
}

/**
 * The title of the reminder row in the rent hero: "Auto-reminded today",
 * "Auto-reminded yesterday", "Auto-reminded on Mon" (within the week),
 * "Auto-reminded on 6 Jan 2027"; "Automatic reminders" while no reminder
 * has gone out.
 */
export function reminderRowTitle(
  lastRemindedAt: string | null,
  todayKey: string = todayDayKey(),
): string {
  if (!lastRemindedAt) {
    return copy.s118.automaticReminders;
  }
  const daysSinceReminder = daysBetweenDayKeys(
    lagosDayKey(lastRemindedAt),
    todayKey,
  );
  if (daysSinceReminder === 0) {
    return copy.s118.autoRemindedToday;
  }
  if (daysSinceReminder === 1) {
    return copy.s118.autoRemindedYesterday;
  }
  return copy.s118.autoRemindedOn(formatRelativeDay(lastRemindedAt));
}

/** Payments as 118 lists them: unpaid first, then the newest. */
export function sortedPayments(
  payments: readonly UnitPayment[],
): UnitPayment[] {
  return [...payments].sort((firstPayment, secondPayment) => {
    const firstIsUnpaid = isUnpaid(firstPayment);
    if (firstIsUnpaid !== isUnpaid(secondPayment)) {
      return firstIsUnpaid ? -1 : 1;
    }
    const firstDate = firstPayment.paidAt ?? firstPayment.dueOn;
    const secondDate = secondPayment.paidAt ?? secondPayment.dueOn;
    return secondDate.localeCompare(firstDate);
  });
}

/**
 * An open proposal as 118 treats it: `waiting` = the landlord's own, not
 * answered yet; `countered` = the tenant suggested other terms.
 */
export function openProposalKind(
  proposal: Schema<"LandlordProposal"> | undefined,
): "waiting" | "countered" | null {
  if (!proposal) {
    return null;
  }
  if (proposal.status !== "OPEN" && proposal.status !== "COUNTERED") {
    return null;
  }
  return proposal.proposedBy === "TENANT" ? "countered" : "waiting";
}
