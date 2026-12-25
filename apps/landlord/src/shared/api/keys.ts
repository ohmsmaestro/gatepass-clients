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
} as const;
