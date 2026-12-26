import { plural } from "@gatepass/core";
import type { ApiError } from "@/api/client/request";
import type {
  LandlordInviteReference,
  LandlordStatus,
} from "@/api/interfaces/landlords";
import type { ServiceChargeBand } from "@/api/interfaces/settings";
import type {
  LandlordIdentity,
  RentStatus,
  ServiceChargeState,
  UnitEstateBill,
  UnitKind,
} from "@/api/interfaces/units";
import { readErrorNumber } from "./api-error";
import { formatAmount, formatDate, formatDayAndMonth } from "./format";
import { type StatusBadgeContent, statusBadge } from "./status";

/**
 * The words and badge tones of People & property (181–188): units,
 * landlords and their invites. Rent is a status only; nothing here formats
 * a rent amount, because the estate never receives one.
 */
export type BadgeContent = StatusBadgeContent;

/** "Palm Avenue · 4-bed" under a unit's name. */
export function unitSummary(street: string, bedrooms: number): string {
  return `${street} · ${bedrooms}-bed`;
}

const UNIT_KIND_LABELS: Record<UnitKind, string> = {
  HOUSE: "House",
  FLAT: "Flat",
};

export function unitKindLabel(kind: UnitKind): string {
  return UNIT_KIND_LABELS[kind];
}

/** "House 12", "House 12 and House 14", "House 12, House 14 and House 16". */
export function joinWithAnd(words: string[]): string {
  if (words.length <= 1) {
    return words[0] ?? "";
  }
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1] ?? ""}`;
}

/**
 * Several unit labels in one cell: "House 12, Flat 3 · Block B". The comma
 * inside a flat's label would read as another unit, so it becomes a dot.
 */
export function unitLabelList(unitLabels: string[]): string {
  return unitLabels
    .map((unitLabel) => unitLabel.replace(", ", " · "))
    .join(", ");
}

/** "3 people · 2 staff", "1 person". */
export function householdSummary(people: number, staff: number): string {
  const peopleText = plural(people, "person", "people");
  return staff > 0 ? `${peopleText} · ${staff} staff` : peopleText;
}

/** "Owes ₦75,000": what the estate is owed, never rent. */
function owesBadge(owedKobo: number): BadgeContent {
  const owesStatusBadge = statusBadge("serviceCharge", "OWES");
  return {
    ...owesStatusBadge,
    label: `${owesStatusBadge.label} ${formatAmount(owedKobo)}`,
  };
}

export function occupancyBadge(occupancy: "OCCUPIED" | "VACANT"): BadgeContent {
  return statusBadge("occupancy", occupancy);
}

/** "Paid", "Owes ₦75,000" or "Owner billed" (a vacant unit; the landlord pays). */
export function serviceChargeBadge(
  serviceCharge: ServiceChargeState,
): BadgeContent {
  if (serviceCharge.status === "PAID") {
    return statusBadge("serviceCharge", "PAID");
  }
  if (serviceCharge.status === "OWES") {
    return owesBadge(serviceCharge.owesKobo);
  }
  return statusBadge("serviceCharge", "OWNER_BILLED");
}

/** One estate bill of a unit: "Paid 16 Dec", "Owes ₦75,000", "Owner billed". */
export function estateBillBadge(estateBill: UnitEstateBill): BadgeContent {
  if (estateBill.status === "PAID") {
    const paidBadge = statusBadge("serviceCharge", "PAID");
    return {
      ...paidBadge,
      label: estateBill.paidOn
        ? `${paidBadge.label} ${formatDayAndMonth(estateBill.paidOn)}`
        : paidBadge.label,
    };
  }
  if (estateBill.status === "CANCELLED") {
    return statusBadge("serviceCharge", "CANCELLED");
  }
  if (estateBill.billedTo !== "TENANT") {
    return statusBadge("serviceCharge", "OWNER_BILLED");
  }
  return estateBill.status === "PART_PAID"
    ? statusBadge("serviceCharge", "PART_PAID")
    : owesBadge(estateBill.amountKobo);
}

/**
 * Rent as the estate may see it: "Up to date", "Overdue" or
 * "Overdue 20 days". `null` when the unit has no tenancy.
 */
export function rentBadge(
  rentStatus: RentStatus | null | undefined,
  overdueDays?: number | null,
): BadgeContent | null {
  if (!rentStatus) {
    return null;
  }
  if (rentStatus === "UP_TO_DATE") {
    return statusBadge("rent", "UP_TO_DATE");
  }
  const overdueBadge = statusBadge("rent", "OVERDUE");
  return {
    ...overdueBadge,
    label: overdueDays
      ? `${overdueBadge.label} ${plural(overdueDays, "day")}`
      : overdueBadge.label,
  };
}

/** "Verified", "Verified · BVN" (estate managers), "Pending"; `null` before joining. */
export function identityBadge(identity: LandlordIdentity): BadgeContent | null {
  if (identity.status === "VERIFIED") {
    const verifiedBadge = statusBadge("identity", "VERIFIED");
    return {
      ...verifiedBadge,
      label: identity.method
        ? `${verifiedBadge.label} · ${identity.method}`
        : verifiedBadge.label,
    };
  }
  if (identity.status === "PENDING" || identity.status === "FAILED") {
    return statusBadge("identity", identity.status);
  }
  return null;
}

/** "Invited today", "Invited 1 day ago", "Invited 2 days ago". */
function invitedAgoLabel(invitedDaysAgo: number | null): string {
  if (invitedDaysAgo === null) {
    return statusBadge("landlord", "INVITED").label;
  }
  return invitedDaysAgo <= 0
    ? "Invited today"
    : `Invited ${plural(invitedDaysAgo, "day")} ago`;
}

/**
 * A landlord's place in the lifecycle: "● Active", "● Joined" (identity
 * pending), "Invited 2 days ago" or "Invite expired".
 */
export function landlordStatusBadge(
  status: LandlordStatus,
  invitedDaysAgo: number | null,
  inviteStatus: LandlordInviteReference["status"] | undefined,
): BadgeContent {
  if (status === "ACTIVE" || status === "JOINED" || status === "CLOSED") {
    return statusBadge("landlord", status);
  }
  return inviteStatus === "EXPIRED"
    ? statusBadge("landlord", "INVITE_EXPIRED")
    : {
        ...statusBadge("landlord", "INVITED"),
        label: invitedAgoLabel(invitedDaysAgo),
      };
}

/** "Standard · ₦75,000 a quarter" */
export function serviceChargeBandLabel(band: ServiceChargeBand): string {
  return `${band.name} · ${formatAmount(band.amountKobo)} a quarter`;
}

/** "Invite sent again · new link expires 31 Dec" */
export function inviteResentMessage(expiresAt: string): string {
  return `Invite sent again · new link expires ${formatDayAndMonth(expiresAt)}`;
}

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 60 * SECONDS_PER_MINUTE;

/**
 * Why a resend was refused: the invite is closed, or it was already sent
 * three times to this landlord in 24 hours (`retryAfterSeconds`).
 */
export function inviteResendErrorMessage(error: ApiError): string {
  if (error.code === "INVITE_NOT_RESENDABLE") {
    return "This invite can’t be sent again. It was accepted or cancelled.";
  }
  if (error.code === "RATE_LIMITED" || error.status === 429) {
    const retryAfterSeconds = readErrorNumber(error, "retryAfterSeconds");
    if (retryAfterSeconds === undefined) {
      return "This invite was sent 3 times in the last 24 hours. Try again later.";
    }
    const waitText =
      retryAfterSeconds >= SECONDS_PER_HOUR
        ? plural(Math.ceil(retryAfterSeconds / SECONDS_PER_HOUR), "hour")
        : plural(
            Math.max(1, Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE)),
            "minute",
          );
    return `This invite was sent 3 times in the last 24 hours. Try again in ${waitText}.`;
  }
  return error.message;
}

/** "3 Mar 2026", or the words for a landlord who has not joined. */
export function joinedOnLabel(joinedOn: string | null): string {
  return joinedOn ? formatDate(joinedOn) : "Not joined yet";
}
