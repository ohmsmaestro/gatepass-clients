import type { Schema } from "@gatepass/api-client";
import {
  addDaysToDayKey,
  formatDayAndDate,
  formatNaira,
  formatNairaCompact,
  formatTime,
  lagosDayKey,
  maskAccountLastFour,
  todayDayKey,
} from "@gatepass/core";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../shared/copy/en";

export type PayoutAccountSummary = Schema<"LandlordPayoutAccountSummary">;
export type PayoutAccount = Schema<"LandlordPayoutAccount">;
export type PayoutHold = Schema<"LandlordPayoutHold">;
type SettlementList = Schema<"LandlordSettlementListResponse">;
type KycStatus = Schema<"LandlordKycStatus">;
type IdentityMethod = Schema<"LandlordKycRequest">["method"];

/** The hold of the account while it still runs, otherwise `null`. */
export function activeHold(
  payoutAccountSummary: PayoutAccountSummary,
  now: Date = new Date(),
): PayoutHold | null {
  const hold = payoutAccountSummary.hold;
  if (!hold || new Date(hold.until).getTime() <= now.getTime()) {
    return null;
  }
  return hold;
}

/** "10:31 am tomorrow", "4:05 pm today" or "10:31 am on Thu 17 Dec". */
function holdEndText(until: string, now: Date): string {
  const time = formatTime(until);
  const untilDayKey = lagosDayKey(until);
  const today = todayDayKey(now);
  if (untilDayKey === today) {
    return copy.s133.holdUntilToday(time);
  }
  if (untilDayKey === addDaysToDayKey(today, 1)) {
    return copy.s133.holdUntilTomorrow(time);
  }
  return copy.s133.holdUntilLater(time, formatDayAndDate(until));
}

/**
 * The amber banner of the held state: "Access Bank •••• 2340 is on a
 * 24-hour hold until 10:31 am tomorrow. Tenants have been notified."
 * Tenants are only told when the account itself changed.
 */
export function holdBannerText(
  account: PayoutAccount,
  hold: PayoutHold,
  now: Date = new Date(),
): string {
  const maskedAccount = maskAccountLastFour(account.bankName, account.last4);
  const until = holdEndText(hold.until, now);
  return hold.reason === "PASSWORD_RESET" || hold.reason === "PASSWORD_CHANGE"
    ? copy.s133.holdBannerPassword(maskedAccount, until)
    : copy.s133.holdBanner(maskedAccount, until);
}

/** Words that depend on how the identity was checked (BVN or NIN). */
export function identityWording(method: IdentityMethod | null) {
  const isBvn = method === "BVN";
  return {
    rowLabel: isBvn
      ? copy.s133.identityBvn
      : method === "NIN"
        ? copy.s133.identityNin
        : copy.s133.identityUnknownMethod,
    cardPill: isBvn
      ? copy.s133.nameMatchesBvn
      : copy.s133.nameMatchesVerifiedName,
    matchStrip: isBvn
      ? copy.s133.matchStripBvn
      : copy.s133.matchStripVerifiedName,
    matchLabel: isBvn
      ? copy.s133.matchLabelBvn
      : copy.s133.matchLabelVerifiedName,
  };
}

export const KYC_STATUS_TONES: Record<KycStatus, StatusTone> = {
  VERIFIED: "allow",
  PENDING: "check",
  FAILED: "deny",
  NOT_STARTED: "neutral",
};

export interface OwnershipProofRow {
  label: string;
  tone: StatusTone;
}

/** "3 of 3 properties"; `null` before the first property exists. */
export function ownershipProofRow(
  ownershipProofs: PayoutAccountSummary["verification"]["ownershipProofs"],
): OwnershipProofRow | null {
  if (ownershipProofs.total === 0) {
    return null;
  }
  return {
    label: copy.s133.proofCount(
      ownershipProofs.verified,
      ownershipProofs.total,
    ),
    tone: ownershipProofs.verified >= ownershipProofs.total ? "allow" : "check",
  };
}

export interface CaretakerAccessRow {
  detail: string;
  countLabel: string;
}

/**
 * The "Caretaker access" row: "Mr Ade can record cash, not withdraw" ·
 * "1 agent". `null` with no caretaker, and the row is then left out.
 */
export function caretakerAccessRow(
  caretakers: PayoutAccountSummary["caretakers"],
): CaretakerAccessRow | null {
  const currentCaretakers = caretakers.filter(
    (caretaker) => caretaker.status !== "REMOVED",
  );
  const [firstCaretaker] = currentCaretakers;
  if (firstCaretaker === undefined) {
    return null;
  }
  const detail =
    currentCaretakers.length > 1
      ? copy.s133.caretakersCannotWithdraw
      : firstCaretaker.permissions.includes("RECORD_CASH")
        ? copy.s133.caretakerRecordsCash(firstCaretaker.firstName)
        : copy.s133.caretakerCannotWithdraw(firstCaretaker.firstName);
  return {
    detail,
    countLabel: copy.s133.agentCount(currentCaretakers.length),
  };
}

/**
 * "₦4.18m paid out this month" under "Settlements"; `undefined` while
 * nothing has been paid out (or settlements are not available), and the
 * row then shows its title alone.
 */
export function paidOutThisMonthText(
  settlements: SettlementList | undefined,
): string | undefined {
  if (!settlements || settlements.paidOutKobo <= 0) {
    return undefined;
  }
  return copy.s133.paidOutThisMonth(
    formatNairaCompact(settlements.paidOutKobo),
  );
}

/**
 * Footer right of the dark card: "₦600,000 pending" from the next queued
 * payout, "Nothing pending" for a month that has payouts and nothing
 * queued, and nothing at all while there are no settlements to judge by.
 */
export function pendingText(
  settlements: SettlementList | undefined,
): string | undefined {
  if (!settlements) {
    return undefined;
  }
  if (settlements.next) {
    return copy.s133.amountPending(formatNaira(settlements.next.amountKobo));
  }
  return settlements.items.length > 0 ? copy.s133.nothingPending : undefined;
}
