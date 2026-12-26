import type { QueryKey } from "@tanstack/react-query";

/**
 * TanStack Query key factory. Every query key is built here so
 * invalidation groups can address them by prefix. Everything that belongs
 * to a landlord profile is keyed `['lnd', profileId, …]`, so a context
 * switch never mixes data. Keys never hold an identity number or a full
 * account number.
 */
export const queryKeys = {
  session: ["session"] as const,
  /** `GET /auth/legal/{type}` (147, 148). Public: readable signed out. */
  legalDocument: (documentType: string) =>
    ["public", "legal", documentType] as const,
  /** `GET /public/app-config`: the minimum supported version. Public. */
  appConfig: () => ["public", "app-config"] as const,
  /** `GET /auth/devices` (142: the label of this phone). */
  devices: () => [...queryKeys.session, "devices"] as const,
  /**
   * `GET /landlord/account/deletion`: the closure that waits on the
   * account. About the person, not a profile; never persisted.
   */
  accountClosure: () => [...queryKeys.session, "account-closure"] as const,
  /** Public invite preview by code (103). Not tied to a session. */
  publicInvite: (inviteCode: string) =>
    ["public", "invites", inviteCode] as const,
  landlord: (landlordProfileId: string) => ["lnd", landlordProfileId] as const,
  onboarding: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "onboarding"] as const,
  account: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "account"] as const,
  /** `GET /landlord/privacy/export`. Holds short-lived links: never persisted. */
  dataExport: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "data-export"] as const,
  payoutAccount: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "payout-account"] as const,
  banks: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "banks"] as const,
  dashboard: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "dashboard"] as const,
  /** Unread count for the bell on 111. */
  notificationsUnread: (landlordProfileId: string) =>
    [
      ...queryKeys.landlord(landlordProfileId),
      "notifications",
      "unread",
    ] as const,
  properties: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "properties"] as const,
  /** Prefix of every property detail. */
  propertyDetails: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "property"] as const,
  property: (landlordProfileId: string, propertyId: string) =>
    [...queryKeys.propertyDetails(landlordProfileId), propertyId] as const,
  /** Prefix of both assigned-unit lists. */
  assignedUnitLists: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "assigned-units"] as const,
  assignedUnits: (landlordProfileId: string, isUnallocatedOnly: boolean) =>
    [
      ...queryKeys.assignedUnitLists(landlordProfileId),
      { unallocated: isUnallocatedOnly },
    ] as const,
  /** Prefix of the unit lists for pickers. */
  unitLists: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "units"] as const,
  units: (
    landlordProfileId: string,
    filter: { occupancy?: "VACANT" | "OCCUPIED"; propertyId?: string },
  ) => [...queryKeys.unitLists(landlordProfileId), filter] as const,
  /** Prefix of every unit detail. */
  unitDetails: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "unit"] as const,
  unit: (landlordProfileId: string, unitId: string) =>
    [...queryKeys.unitDetails(landlordProfileId), unitId] as const,
  /** Prefix of every tenancy. */
  tenancies: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "tenancy"] as const,
  tenancy: (landlordProfileId: string, tenancyId: string) =>
    [...queryKeys.tenancies(landlordProfileId), tenancyId] as const,
  tenantInvites: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "tenant-invites"] as const,
  /** Prefix of the tenancy lists (tenant picker on 130). */
  tenancyLists: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "tenancies"] as const,
  tenancyList: (landlordProfileId: string, filter: object) =>
    [...queryKeys.tenancyLists(landlordProfileId), filter] as const,
  reminderSettings: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "reminder-settings"] as const,
  reminderLog: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "reminder-log"] as const,
  /** Prefix of every ledger list. */
  ledgerLists: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "ledger"] as const,
  ledger: (landlordProfileId: string, filter: object) =>
    [...queryKeys.ledgerLists(landlordProfileId), filter] as const,
  /** One off-app record (130); under the ledger prefix, so it is refreshed with it. */
  offAppPayment: (landlordProfileId: string, offAppPaymentId: string) =>
    [
      ...queryKeys.ledgerLists(landlordProfileId),
      "off-app-payment",
      offAppPaymentId,
    ] as const,
  /** Prefix of every receipt. */
  receipts: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "receipt"] as const,
  receipt: (landlordProfileId: string, reference: string) =>
    [...queryKeys.receipts(landlordProfileId), reference] as const,
  /** Prefix of every dispute. */
  disputes: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "dispute"] as const,
  dispute: (landlordProfileId: string, disputeId: string) =>
    [...queryKeys.disputes(landlordProfileId), disputeId] as const,
  /**
   * What `POST /landlord/disputes/{id}/respond` answered, kept for the
   * read-only state of 131 (the detail does not carry the response). Never
   * requested; outside the `disputes` prefix so it is not invalidated.
   */
  disputeAnswer: (landlordProfileId: string, disputeId: string) =>
    [
      ...queryKeys.landlord(landlordProfileId),
      "dispute-answer",
      disputeId,
    ] as const,
  /** Prefix of every settlements month. */
  settlementLists: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "settlements"] as const,
  /** `month` is `YYYY-MM`. */
  settlements: (landlordProfileId: string, month: string) =>
    [...queryKeys.settlementLists(landlordProfileId), month] as const,
  caretakers: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "caretakers"] as const,
  /** Prefix of the inbox and of the unread count. */
  notifications: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "notifications"] as const,
  notificationList: (landlordProfileId: string) =>
    [...queryKeys.notifications(landlordProfileId), "list"] as const,
  notificationPreferences: (landlordProfileId: string) =>
    [
      ...queryKeys.landlord(landlordProfileId),
      "notification-preferences",
    ] as const,
  help: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "help"] as const,
  supportConversation: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "support-conversation"] as const,
  /** A short-lived download link; never persisted. */
  file: (landlordProfileId: string, fileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "file", fileId] as const,
} as const;

/**
 * The profile-scoped keys that are written to the persisted cache
 * (SYSTEM_DESIGN section 10, column "Persisted"), by the segment after the
 * profile id. Kept out: the assigned-unit and picker lists, disputes
 * (evidence), file links (they expire) and anything outside a profile
 * except the public legal documents. Bank data in the persisted answers
 * is masked by the platform.
 */
const PERSISTED_PROFILE_SEGMENTS: ReadonlySet<string> = new Set([
  "onboarding",
  "dashboard",
  "properties",
  "property",
  "unit",
  "tenancy",
  "tenant-invites",
  "reminder-settings",
  "reminder-log",
  "ledger",
  "receipt",
  "payout-account",
  "banks",
  "settlements",
  "caretakers",
  "account",
  "notifications",
  "notification-preferences",
  "help",
]);

/** The allow-list of the persisted query cache (LND-111). */
export function shouldPersistQueryKey(queryKey: QueryKey): boolean {
  const [scope, profileIdOrSegment, profileSegment] = queryKey;
  if (scope === "public") {
    return profileIdOrSegment === "legal";
  }
  return (
    scope === "lnd" &&
    typeof profileSegment === "string" &&
    PERSISTED_PROFILE_SEGMENTS.has(profileSegment)
  );
}
