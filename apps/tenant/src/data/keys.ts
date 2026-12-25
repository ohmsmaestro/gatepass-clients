/**
 * TanStack Query key factory (SYSTEM_DESIGN section 10). Every query key is
 * built here so invalidation groups can address them by prefix. The active
 * tenancy id is part of every tenancy-scoped key, so switching homes never
 * shows another home's data. Keys never hold a gate code or a pass token.
 */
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
} as const;

/** How long each read stays fresh, in milliseconds (SYSTEM_DESIGN section 10). */
export const staleTimes = {
  tenancies: 5 * 60_000,
  home: 30_000,
  estate: 24 * 60 * 60_000,
  passOptions: 5 * 60_000,
  passes: 30_000,
  pass: 15_000,
} as const;
