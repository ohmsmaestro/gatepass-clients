/**
 * TanStack Query key factory (SYSTEM_DESIGN section 10). Every query key is
 * built here so invalidation groups can address them by prefix. The active
 * tenancy id is part of every tenancy-scoped key, so switching homes never
 * shows another home's data. Keys never hold a gate code or a pass token.
 */
import type { QueryKey } from "@tanstack/react-query";

export type PassListTab = "ACTIVE" | "UPCOMING" | "PAST";

export const queryKeys = {
  session: ["session"] as const,
  me: () => [...queryKeys.session, "me"] as const,
  /** Public invite preview by code (07). Not tied to a session. */
  publicInvite: (inviteCode: string) =>
    ["public", "invites", inviteCode] as const,
  /** The tenancy invite under review (13). */
  tenancyInvite: (inviteId: string) =>
    [...queryKeys.session, "tenancy-invites", inviteId] as const,
  /** Every home of the signed-in user, for the unit switcher. Not tenancy-scoped. */
  tenancies: () => [...queryKeys.session, "tenancies"] as const,
  /** Prefix of everything that belongs to one home. */
  tenancy: (tenancyId: string) =>
    [...queryKeys.session, "tenancy", tenancyId] as const,
  home: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "home"] as const,
  estate: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "estate"] as const,
  passOptions: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "pass-options"] as const,
  /** Prefix of the three pass lists. */
  passLists: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "passes"] as const,
  passes: (tenancyId: string, tab: PassListTab) =>
    [...queryKeys.passLists(tenancyId), tab] as const,
  /** Prefix of every pass detail. */
  passDetails: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "pass"] as const,
  pass: (tenancyId: string, passId: string) =>
    [...queryKeys.passDetails(tenancyId), passId] as const,
  /** The short-lived read URL of a file, e.g. a gate photo. */
  file: (tenancyId: string, fileId: string) =>
    [...queryKeys.tenancy(tenancyId), "file", fileId] as const,
  walkInRequest: (tenancyId: string, walkInRequestId: string) =>
    [...queryKeys.tenancy(tenancyId), "walk-in", walkInRequestId] as const,
  /** Arrivals of one event pass (26). */
  eventArrivals: (tenancyId: string, passId: string) =>
    [...queryKeys.tenancy(tenancyId), "arrivals", passId] as const,
  /** Prefix of every filter of the visit log (28). */
  visitLists: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "visits"] as const,
  visits: (tenancyId: string, category: string) =>
    [...queryKeys.visitLists(tenancyId), category] as const,
  /** Prefix of every tab of the notification centre (29). */
  notificationLists: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "notifications"] as const,
  notifications: (tenancyId: string, category: string) =>
    [...queryKeys.notificationLists(tenancyId), category] as const,
  notificationPreferences: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "notification-preferences"] as const,
  /** The tenancy card (31): terms in force, history, documents. */
  tenancyDetail: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "tenancy"] as const,
  proposal: (tenancyId: string, proposalId: string) =>
    [...queryKeys.tenancy(tenancyId), "proposal", proposalId] as const,
  household: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "household"] as const,
  wallet: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "wallet"] as const,
  banks: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "banks"] as const,
  help: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "help"] as const,
  supportConversation: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "support", "conversation"] as const,
  privacyExport: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "privacy-export"] as const,
  accountDeletion: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "account-deletion"] as const,
  /** The bills hub (34): rent status, open charges, power. */
  bills: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "bills"] as const,
  /** Checkout (35): plans, service charge, methods, payee. */
  rentOptions: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "rent-options"] as const,
  /** Banks that can pay by USSD (35, the power method sheet). */
  ussdBanks: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "banks", "ussd"] as const,
  /** Prefix of every payment intent being watched. */
  payments: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "payment"] as const,
  payment: (tenancyId: string, intentId: string) =>
    [...queryKeys.payments(tenancyId), intentId] as const,
  /** Prefix of every filter of the payment history (40). */
  paymentHistoryLists: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "payment-history"] as const,
  paymentHistory: (tenancyId: string, kind: string) =>
    [...queryKeys.paymentHistoryLists(tenancyId), kind] as const,
  /** Prefix of every receipt. */
  receipts: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "receipt"] as const,
  receipt: (tenancyId: string, reference: string) =>
    [...queryKeys.receipts(tenancyId), reference] as const,
  /** A statement or visit-log export being prepared. */
  exportJob: (tenancyId: string, exportId: string) =>
    [...queryKeys.tenancy(tenancyId), "export", exportId] as const,
  /** Prefix of the landlord-recorded payments (44). */
  offAppPayments: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "off-app"] as const,
  offAppPaymentsAwaiting: (tenancyId: string) =>
    [...queryKeys.offAppPayments(tenancyId), "awaiting"] as const,
  offAppPayment: (tenancyId: string, offAppPaymentId: string) =>
    [...queryKeys.offAppPayments(tenancyId), "record", offAppPaymentId] as const,
  /** Prefix of every dispute case (43). */
  disputes: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "dispute"] as const,
  dispute: (tenancyId: string, disputeId: string) =>
    [...queryKeys.disputes(tenancyId), disputeId] as const,
  meters: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "meters"] as const,
  /** Fee and estimated units of the preset amounts for one meter (46). */
  powerQuotes: (tenancyId: string, meterId: string) =>
    [...queryKeys.tenancy(tenancyId), "power-quotes", meterId] as const,
  /** The list of electricity purchases ("Recent tokens"). */
  powerPurchases: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "power-purchases"] as const,
  /** Prefix of every electricity purchase being watched. */
  powerPurchaseDetails: (tenancyId: string) =>
    [...queryKeys.tenancy(tenancyId), "power-purchase"] as const,
  powerPurchase: (tenancyId: string, purchaseId: string) =>
    [...queryKeys.powerPurchaseDetails(tenancyId), purchaseId] as const,
  /** Signed-in devices (52). Belongs to the account, not to a home. */
  devices: () => [...queryKeys.session, "devices"] as const,
  consents: () => [...queryKeys.session, "consents"] as const,
  /** A legal document (Terms, Privacy notice). Readable before sign-in. */
  legalDocument: (documentType: string) =>
    ["public", "legal", documentType] as const,
  /** Minimum supported version and flags: `GET /public/app-config`. */
  appConfig: () => ["public", "app-config"] as const,
} as const;

/** How long each read stays fresh, in milliseconds (SYSTEM_DESIGN section 10). */
export const staleTimes = {
  tenancies: 5 * 60_000,
  home: 30_000,
  estate: 24 * 60 * 60_000,
  passOptions: 5 * 60_000,
  passes: 30_000,
  pass: 15_000,
  eventArrivals: 10_000,
  walkInRequest: 0,
  visits: 60_000,
  notifications: 30_000,
  notificationPreferences: 10 * 60_000,
  tenancyDetail: 5 * 60_000,
  proposal: 0,
  household: 2 * 60_000,
  wallet: 30_000,
  banks: 24 * 60 * 60_000,
  bills: 60_000,
  rentOptions: 0,
  payment: 0,
  paymentHistory: 60_000,
  receipt: 24 * 60 * 60_000,
  offAppPayments: 30_000,
  dispute: 60_000,
  meters: 10 * 60_000,
  powerQuotes: 5 * 60_000,
  powerPurchases: 60_000,
  powerPurchase: 0,
  devices: 0,
  consents: 10 * 60_000,
  legalDocument: 24 * 60 * 60_000,
  help: 24 * 60 * 60_000,
  supportConversation: 0,
  privacyExport: 5 * 60_000,
  appConfig: 60 * 60_000,
} as const;

/**
 * The tenancy-scoped keys that are written to the persisted cache
 * (SYSTEM_DESIGN section 10, column "Persisted"), by the segment after the
 * tenancy id. Everything else stays in memory: live or short-lived answers
 * (arrivals, walk-in requests, payments under way, quotes), money that
 * must be fresh (rent options, wallet), and file URLs, which expire.
 */
const PERSISTED_TENANCY_SEGMENTS: ReadonlySet<string> = new Set([
  "home",
  "estate",
  "pass-options",
  "passes",
  "pass",
  "visits",
  "notifications",
  "tenancy",
  "bills",
  "payment-history",
  "receipt",
  "meters",
  "power-purchases",
  "power-purchase",
  "household",
  "help",
  "support",
]);

/** Session-level keys that are persisted: `me` and the list of homes. */
const PERSISTED_SESSION_SEGMENTS: ReadonlySet<string> = new Set([
  "me",
  "tenancies",
]);

/**
 * The allow-list of the persisted query cache (TEN-105). Legal documents
 * are public and kept; nothing else outside the session is.
 */
export function shouldPersistQueryKey(queryKey: QueryKey): boolean {
  const [scope, segment, tenancyId, tenancySegment] = queryKey;
  if (scope === "public") {
    return segment === "legal";
  }
  if (scope !== "session" || typeof segment !== "string") {
    return false;
  }
  if (segment === "tenancy" && typeof tenancyId === "string") {
    return (
      typeof tenancySegment === "string" &&
      PERSISTED_TENANCY_SEGMENTS.has(tenancySegment)
    );
  }
  return PERSISTED_SESSION_SEGMENTS.has(segment);
}

/**
 * The persisted answers that can carry a photo taken at the gate
 * (TEN-217): the home screen (a walk-in waiting for an answer), the visit
 * log and the notification centre.
 */
const GATE_PHOTO_TENANCY_SEGMENTS: ReadonlySet<string> = new Set([
  "home",
  "visits",
  "notifications",
]);

/** `photoUrl`, `gatePhotoUrl`, `staffPhotoUrl`: a signed, short-lived link. */
const PHOTO_LINK_FIELD = /photoUrl$/i;

function withoutPhotoLinks(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(withoutPhotoLinks);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([fieldName, fieldValue]) => [
      fieldName,
      PHOTO_LINK_FIELD.test(fieldName) && typeof fieldValue === "string"
        ? null
        : withoutPhotoLinks(fieldValue),
    ]),
  );
}

/**
 * What is written to the persisted cache for one query (TEN-217): the
 * answer, with every photo link of a gate answer set to `null`. A link to
 * a photo of a visitor is signed and short-lived; it has no use after a
 * restart and must not sit on the phone. The copy in memory keeps its
 * links, and a restored answer is stale, so the screen reads them again.
 */
export function redactPersistedQueryData(
  queryKey: QueryKey,
  data: unknown,
): unknown {
  const [scope, segment, , tenancySegment] = queryKey;
  if (
    scope === "session" &&
    segment === "tenancy" &&
    typeof tenancySegment === "string" &&
    GATE_PHOTO_TENANCY_SEGMENTS.has(tenancySegment)
  ) {
    return withoutPhotoLinks(data);
  }
  return data;
}
