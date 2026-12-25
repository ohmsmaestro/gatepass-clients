/**
 * TanStack Query key factory. Every query key is built here so
 * invalidation groups can address them by prefix. Keys never hold an
 * identity number or a full account number.
 */
export const queryKeys = {
  session: ["session"] as const,
  /** Public invite preview by code (103). Not tied to a session. */
  publicInvite: (inviteCode: string) =>
    ["public", "invites", inviteCode] as const,
  landlord: (landlordProfileId: string) =>
    [...queryKeys.session, "landlord", landlordProfileId] as const,
  onboarding: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "onboarding"] as const,
  account: (landlordProfileId: string) =>
    [...queryKeys.landlord(landlordProfileId), "account"] as const,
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
} as const;
