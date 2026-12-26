/**
 * Fields the platform is adding to the contract while this build is
 * written. The generated API types do not know them yet, so each is read
 * here through a narrow local type: the field is optional, and without it
 * the screen behaves as it did before. When a field lands in
 * `@gatepass/api-client`, read it from the generated type and delete its
 * reader below. The names are assumptions until then.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function textField(source: unknown, fieldName: string): string | null {
  if (!isRecord(source)) {
    return null;
  }
  const fieldValue = source[fieldName];
  return typeof fieldValue === "string" && fieldValue.length > 0
    ? fieldValue
    : null;
}

function flagField(source: unknown, fieldName: string): boolean | null {
  if (!isRecord(source)) {
    return null;
  }
  const fieldValue = source[fieldName];
  return typeof fieldValue === "boolean" ? fieldValue : null;
}

// Adopt when contract field lands (LND-124): `POST /auth/password/reset`
// answers with a body instead of `204`.
/** Assumed body of a password reset: when it took effect and the payout hold. */
export interface PendingPasswordResetResult {
  /** ISO time the password changed. Assumed name: `changedAt`. */
  changedAt?: string;
  /** ISO time payouts resume. Assumed name: `payoutHoldUntil`. */
  payoutHoldUntil?: string;
}

/** The two times of 102 from the reset answer; `null` where it has none. */
export function readPasswordResetResult(responseBody: unknown): {
  changedAt: string | null;
  payoutHoldUntil: string | null;
} {
  return {
    changedAt: textField(responseBody, "changedAt"),
    payoutHoldUntil: textField(responseBody, "payoutHoldUntil"),
  };
}

// Adopt when contract field lands (LND-151, LND-164): the unit says that
// its service charge is set by an estate band.
/** Assumed flag on a landlord unit (detail and list item). */
export interface PendingServiceChargeBand {
  /** True when the estate's band sets the service charge. Assumed name: `serviceChargeLocked`. */
  serviceChargeLocked?: boolean;
}

/** Whether the unit's service charge is read-only (an estate band sets it). */
export function isServiceChargeLocked(unit: unknown): boolean {
  return flagField(unit, "serviceChargeLocked") === true;
}

// Adopt when contract field lands (LND-164): the unit says whether its
// estate has house rules to share with a tenant.
/** Assumed flag on a landlord unit (list item). */
export interface PendingEstateRules {
  /** False when the estate has published no rules. Assumed name: `estateHasRules`. */
  estateHasRules?: boolean;
}

/**
 * Whether "Share estate rules" is offered for the unit. Without the field
 * the toggle is shown, as before.
 */
export function estateHasRules(unit: unknown): boolean {
  return flagField(unit, "estateHasRules") !== false;
}

// Adopt when contract field lands (LND-138): the public invite preview of
// a caretaker invite names the property.
/** Assumed field on `GET /public/invites/{code}` for a `CARETAKER` invite. */
export interface PendingInviteProperty {
  /** "Okafor Court". Assumed name: `propertyName`. */
  propertyName?: string;
}

/** The property a caretaker is invited to; `null` while the preview has none. */
export function invitePropertyName(invite: unknown): string | null {
  return textField(invite, "propertyName");
}

// Adopt when contract field lands (LND-172): the tenancy end carries the
// day its deposit refund was paid.
/** Assumed field on the tenancy end of a unit (`LandlordTenancyEnd`). */
export interface PendingRefundPaidDate {
  /** ISO date or time the refund was paid. Assumed name: `refundPaidAt`. */
  refundPaidAt?: string;
}

/** When the deposit refund was paid; `null` while the contract has no date. */
export function refundPaidAt(tenancyEnd: unknown): string | null {
  return textField(tenancyEnd, "refundPaidAt");
}
