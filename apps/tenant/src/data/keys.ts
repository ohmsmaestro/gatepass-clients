/**
 * TanStack Query key factory. Every query key is built here so
 * invalidation groups can address them by prefix.
 */
export const queryKeys = {
  session: ["session"] as const,
  me: () => [...queryKeys.session, "me"] as const,
  /** Public invite preview by code (07). Not tied to a session. */
  publicInvite: (inviteCode: string) =>
    ["public", "invites", inviteCode] as const,
  /** The tenancy invite under review (13). */
  tenancyInvite: (inviteId: string) =>
    [...queryKeys.session, "tenancy-invites", inviteId] as const,
} as const;
