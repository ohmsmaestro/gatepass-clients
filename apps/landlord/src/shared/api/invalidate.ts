import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./keys";

/**
 * Named invalidation groups. A mutation hook states its consequences in one
 * line instead of listing query keys.
 */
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
