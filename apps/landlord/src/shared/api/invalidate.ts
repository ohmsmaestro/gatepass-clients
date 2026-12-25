import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { queryKeys } from "./keys";

/**
 * Named invalidation groups (SYSTEM_DESIGN section 10). A mutation hook
 * states its consequences in one line instead of listing query keys.
 */
function invalidateAll(
  queryClient: QueryClient,
  keyPrefixes: readonly QueryKey[],
): Promise<void> {
  return Promise.all(
    keyPrefixes.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  ).then(() => undefined);
}

export function afterIdentityVerified(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: queryKeys.landlord(landlordProfileId),
  });
}

/** Onboarding, payout account, dashboard and account all read the payout account. */
export function afterPayoutAccountSaved(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: queryKeys.landlord(landlordProfileId),
  });
}

/** A property was added or edited (113). */
export function afterPropertySaved(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.properties(landlordProfileId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.assignedUnitLists(landlordProfileId),
    queryKeys.unitLists(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
    queryKeys.onboarding(landlordProfileId),
    // The payout screen counts verified proofs of ownership.
    queryKeys.payoutAccount(landlordProfileId),
  ]);
}

/** A unit's listing was saved (116). */
export function afterUnitListingSaved(
  queryClient: QueryClient,
  landlordProfileId: string,
  unitId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.unit(landlordProfileId, unitId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.properties(landlordProfileId),
    queryKeys.unitLists(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A tenant invite was sent, resent or cancelled (119, 121). */
export function afterTenantInviteChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.tenantInvites(landlordProfileId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.properties(landlordProfileId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.unitLists(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
    queryKeys.account(landlordProfileId),
  ]);
}

/** Terms were proposed, accepted, declined or withdrawn (122, 118). */
export function afterProposalChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.tenancy(landlordProfileId, tenancyId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A tenancy was set to end, or its ending was withdrawn (124, 118). */
export function afterTenancyEndChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.tenancy(landlordProfileId, tenancyId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.properties(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A manual reminder went out (118). */
export function afterReminderSent(
  queryClient: QueryClient,
  landlordProfileId: string,
  unitId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.unit(landlordProfileId, unitId),
  ]);
}
