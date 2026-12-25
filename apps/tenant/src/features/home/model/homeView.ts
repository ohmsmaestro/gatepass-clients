import type { Schema } from "@gatepass/api-client";
import {
  daysBetweenDayKeys,
  formatDayAndMonth,
  formatNairaCompact,
} from "@gatepass/core";
import type { AvatarTone } from "@gatepass/mobile-ui";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../copy/en";

export type Home = Schema<"TenantHome">;
export type WalkInRequest = Schema<"TenantWalkInRequest">;
export type ExpectedVisitor = Home["expectedToday"][number];
export type RecentPayment = NonNullable<Home["recentPayments"]>[number];

const AVATAR_TONES: Record<ExpectedVisitor["type"], AvatarTone> = {
  GUEST: "tint",
  DELIVERY: "amber",
  STAFF: "purple",
  EVENT: "pink",
};

export function expectedAvatarTone(visitor: ExpectedVisitor): AvatarTone {
  return AVATAR_TONES[visitor.type];
}

/** The chip of an "Expected today" row: Expected, Inside / On site, Left… */
export function expectedStatusChip(visitor: ExpectedVisitor): {
  label: string;
  tone: StatusTone;
} {
  const statusCopy = copy.home.expected.status;
  switch (visitor.displayStatus) {
    case "INSIDE":
      return {
        label:
          visitor.type === "STAFF" || visitor.type === "DELIVERY"
            ? statusCopy.onSite
            : statusCopy.inside,
        tone: "allow",
      };
    case "USED":
    case "ENDED":
      return { label: statusCopy.left, tone: "neutral" };
    case "EXPIRED":
      return { label: statusCopy.expired, tone: "neutral" };
    case "REVOKED":
      return { label: statusCopy.revoked, tone: "deny" };
    case "PAUSED":
      return { label: statusCopy.paused, tone: "check" };
    case "RECURRING":
    case "EXPECTED":
    case "SCHEDULED":
    case "ACTIVE":
      return { label: statusCopy.expected, tone: "neutral" };
  }
}

/** Where an "Expected today" row leads: staff → the staff pass, event → arrivals, else the pass. */
export function expectedRowTarget(
  visitor: ExpectedVisitor,
): "PassDetail" | "StaffPass" | "EventLive" {
  if (visitor.type === "STAFF") {
    return "StaffPass";
  }
  return visitor.type === "EVENT" ? "EventLive" : "PassDetail";
}

/**
 * The rent period as four quarter segments: how many of its days are used
 * and how full each quarter is (0 to 1). The period is the one the platform
 * sends (`periodStartsOn` to `periodEndsOn`, both days counted), so a
 * leap year or a tenancy shorter than a year reads right.
 */
export function rentPeriodProgress(rent: {
  daysLeft: number;
  periodStartsOn: string;
  periodEndsOn: string;
}): {
  daysUsed: number;
  daysInPeriod: number;
  quarterFills: [number, number, number, number];
} {
  const daysInPeriod = Math.max(
    1,
    daysBetweenDayKeys(rent.periodStartsOn, rent.periodEndsOn) + 1,
  );
  const daysUsed = Math.min(
    daysInPeriod,
    Math.max(0, daysInPeriod - rent.daysLeft),
  );
  const quartersUsed = (daysUsed / daysInPeriod) * 4;
  const fillOf = (quarterPosition: number) =>
    Math.min(1, Math.max(0, quartersUsed - quarterPosition));
  return {
    daysUsed,
    daysInPeriod,
    quarterFills: [fillOf(0), fillOf(1), fillOf(2), fillOf(3)],
  };
}

/** The icon of a "Recent payments" row: a bolt for electricity, a receipt otherwise. */
export function paymentIconName(payment: RecentPayment): "bolt" | "receipt" {
  return payment.kind === "ELECTRICITY" ? "bolt" : "receipt";
}

/**
 * The "Bills due" cell: the total as "₦85.5k" with "Next 31 Dec". Until
 * billing knows the home's bills both values are null and the cell reads
 * "—"; a total of zero reads "Nothing due".
 */
export function billsCell(bills: NonNullable<Home["bills"]>): {
  value: string;
  detail: string | undefined;
} {
  if (bills.amountDueKobo === null) {
    return { value: copy.home.today.billsUnknown, detail: undefined };
  }
  if (bills.amountDueKobo === 0) {
    return {
      value: formatNairaCompact(0),
      detail: copy.home.today.billsNothingDue,
    };
  }
  return {
    value: formatNairaCompact(bills.amountDueKobo),
    detail:
      bills.nextDueOn === null
        ? undefined
        : copy.home.today.billsNext(formatDayAndMonth(bills.nextDueOn)),
  };
}

/** Whether a walk-in request still waits for an answer. */
export function isWalkInOpen(walkInRequest: WalkInRequest): boolean {
  return (
    walkInRequest.status === "PENDING" ||
    walkInRequest.status === "CALLING" ||
    walkInRequest.status === "ESCALATED"
  );
}
