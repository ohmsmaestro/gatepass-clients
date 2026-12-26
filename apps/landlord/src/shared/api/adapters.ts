/**
 * Gap adapters (TICKETS LND-108): one named place for what the app does
 * where the platform contract leaves something open, one adapter per gap
 * of SYSTEM_DESIGN section 14 that is still in use (G-07, G-11, G-13 to
 * G-17, G-19). Pure TypeScript: types and plain functions only, so the
 * `model/` files, the hooks and the screens can all call them. The words
 * shown for each case stay in the copy catalogue; the navigation table
 * stays in `navigation/targets.ts`.
 */
import type { Schema } from "@gatepass/api-client";

// ---------------------------------------------------------------------------
// G-07 · Item shapes the catalogue lists by name only
// ---------------------------------------------------------------------------

type LedgerEntryShape = Pick<
  Schema<"LandlordLedgerEntry">,
  "method" | "offAppPaymentId"
>;

const OFF_APP_METHODS = ["CASH", "TRANSFER", "CHEQUE"] as const;
/** How a payment recorded outside the app was received. */
export type OffAppMethod = (typeof OFF_APP_METHODS)[number];

/**
 * G-07: the off-app method of a ledger entry, read from the list item
 * alone (nothing extra is fetched). An entry that names one of the three
 * methods has it; an entry that carries an `offAppPaymentId` without a
 * method counts as cash; any other entry is not an off-app payment.
 */
export function offAppMethodOfLedgerEntry(
  entry: LedgerEntryShape,
): OffAppMethod | null {
  const method = OFF_APP_METHODS.find(
    (offAppMethod) => offAppMethod === entry.method,
  );
  if (method) {
    return method;
  }
  return entry.offAppPaymentId === undefined ? null : "CASH";
}

// ---------------------------------------------------------------------------
// G-11 · Reminder hero figures and what `null` means on the late switches
// ---------------------------------------------------------------------------

/**
 * G-11: `lateEveryDays` and `landlordSummaryAfterDays` are a number of
 * days while the switch is on and `null` while it is off.
 */
export function isReminderIntervalOn(intervalDays: number | null): boolean {
  return intervalDays !== null;
}

type ReminderStats = Schema<"LandlordReminderSettingsResponse">["stats"];

/** The two hero figures of 126 that the platform may not send. */
export interface ReminderHeroFigures {
  /** `null`: neither the statistics nor the dashboard know it. */
  tenantCount: number | null;
  /** Day key of the next send; `undefined` when the platform sends none. */
  nextSendOn: string | undefined;
}

/**
 * G-11: the tenant count of the hero comes from the saved statistics and
 * falls back to the occupied units of the dashboard; "Next" has no
 * fallback and reads "–" when it is absent.
 */
export function reminderHeroFigures(
  stats: ReminderStats | null,
  occupiedUnitCount: number | null,
): ReminderHeroFigures {
  return {
    tenantCount: stats?.tenantCount ?? occupiedUnitCount,
    nextSendOn: stats?.nextSendOn,
  };
}

// ---------------------------------------------------------------------------
// G-13 · Sub-lines of 137 from five separate reads
// ---------------------------------------------------------------------------

/**
 * G-13: what one of the five separate reads behind 137 has to offer while
 * `GET /landlord/account` cannot answer (payout account, settlements of
 * the month, reminder settings, tenant invites, caretakers).
 */
export interface AccountRead<ReadData> {
  data: ReadData | undefined;
  /** Still fetching for the first time. */
  isPending: boolean;
}

/** G-13: the invite counts the summary would have sent, from the list. */
export function inviteCountsFromList(
  invites: readonly { status: Schema<"LandlordInviteStatus"> }[],
): { waiting: number; expired: number } {
  return {
    waiting: invites.filter((invite) => invite.status === "WAITING").length,
    expired: invites.filter((invite) => invite.status === "EXPIRED").length,
  };
}

/** G-13: the caretakers the summary would have counted (removed ones left out). */
export function currentCaretakersFromList<
  Caretaker extends { status: Schema<"LandlordCaretaker">["status"] },
>(caretakers: readonly Caretaker[]): Caretaker[] {
  return caretakers.filter((caretaker) => caretaker.status !== "REMOVED");
}

// ---------------------------------------------------------------------------
// G-14 · "Last changed 2 months ago" on 142
// ---------------------------------------------------------------------------

/**
 * G-14: when the password was last changed, from the signed-in user of
 * `GET /auth/me`; `null` (the line is hidden) until the date is known.
 */
export function passwordChangedAtOf(
  user: { passwordChangedAt?: string | null } | null | undefined,
): string | null {
  return user?.passwordChangedAt ? user.passwordChangedAt : null;
}

// ---------------------------------------------------------------------------
// G-15 · "Right now this unit is Vacant / Occupied" on 116
// ---------------------------------------------------------------------------

/** The answer on 116; the listing request has no field for it. */
export type UnitOccupancyAnswer = "VACANT" | "OCCUPIED";

/**
 * G-15: the occupancy answer is kept on the phone only and never sent; it
 * becomes the `isOccupied` route parameter that words the next step (117).
 */
export function occupancyKeptOnDevice(answer: UnitOccupancyAnswer): {
  isOccupied: boolean;
} {
  return { isOccupied: answer === "OCCUPIED" };
}

// ---------------------------------------------------------------------------
// G-16 · Attaching another assigned unit to a property
// ---------------------------------------------------------------------------

/**
 * G-16: the body of `PATCH /landlord/properties/{id}` that adds one
 * assigned unit to an existing property ("Add unit" on 115).
 */
export function attachUnitChanges(
  unitId: string,
): Schema<"LandlordUpdatePropertyRequest"> {
  return { addUnitIds: [unitId] };
}

// ---------------------------------------------------------------------------
// G-17 · "Report" on 129
// ---------------------------------------------------------------------------

/** Where "Report" on a receipt leads. */
export type ReceiptReportRoute =
  { kind: "dispute"; disputeId: string } | { kind: "support" };

/**
 * G-17: a landlord cannot raise a dispute. "Report" opens the open dispute
 * of the payment when there is one and this person may answer disputes;
 * otherwise it opens support with the payment reference pre-filled.
 */
export function receiptReportRoute(
  openDisputeId: string | null,
  canRespondToDisputes: boolean,
): ReceiptReportRoute {
  return openDisputeId !== null && canRespondToDisputes
    ? { kind: "dispute", disputeId: openDisputeId }
    : { kind: "support" };
}

// ---------------------------------------------------------------------------
// G-19 · Push routing: `data.type` is the catalogue code
// ---------------------------------------------------------------------------

/** The fields a notification's `data` can carry; all optional and untrusted. */
export type NotificationData = Readonly<Record<string, unknown>>;

/**
 * G-19: the catalogue codes the app routes somewhere other than the inbox.
 * `data.type` of a push or inbox item equals the catalogue code.
 */
export const ROUTED_NOTIFICATION_TYPES = [
  "PAYMENT_REVERSED_LANDLORD",
  "PAYMENT_REFUNDED_LANDLORD",
  "PAYMENT_RECEIVED",
  "PAYOUT_SENT",
  "PAYOUT_FAILED",
  "PAYOUT_REVERSED",
  "PAYOUT_ACCOUNT_CHANGED",
  "DISPUTE_OPENED",
  "DISPUTE_RESOLVED",
  "DISPUTE_ESCALATED",
  "OFFAPP_PAYMENT_CONFIRMED",
  "INVITE_EXPIRED",
  "INVITE_ACCEPTED",
  "TERMS_ACCEPTED",
  "TERMS_COUNTERED",
  "TERMS_PROPOSED",
  "TERMS_REPLY_REMINDER",
  "TENANCY_ENDING",
  "RENT_LATE_SUMMARY",
  "REMINDER_COPY",
  "REMINDER_WEEKLY_SUMMARY",
  "SUPPORT_REPLY",
  "DATA_EXPORT_READY",
] as const;
export type RoutedNotificationType = (typeof ROUTED_NOTIFICATION_TYPES)[number];

/**
 * G-19: the catalogue code of a notification, or `null` for a type the app
 * has no route for (the caller opens the inbox).
 */
export function routedNotificationType(
  notificationType: string,
): RoutedNotificationType | null {
  return (
    ROUTED_NOTIFICATION_TYPES.find(
      (routedType) => routedType === notificationType,
    ) ?? null
  );
}

/**
 * G-19: the first non-empty text among the named fields of a
 * notification's `data`, or "" (the caller opens the inbox, or the list
 * the item belongs to, when the id is missing).
 */
export function notificationTextField(
  data: NotificationData,
  ...fieldNames: string[]
): string {
  for (const fieldName of fieldNames) {
    const fieldValue = data[fieldName];
    if (typeof fieldValue === "string" && fieldValue.length > 0) {
      return fieldValue;
    }
  }
  return "";
}
