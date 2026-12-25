import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { queryKeys } from "./keys";

/**
 * Named invalidation groups (SYSTEM_DESIGN section 10). A mutation hook
 * states its consequences in one line (`afterPassChanged`, …) instead of
 * listing query keys. Groups are added with the features that need them.
 */
function invalidateAll(
  queryClient: QueryClient,
  keyPrefixes: readonly QueryKey[],
): Promise<void> {
  return Promise.all(
    keyPrefixes.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  ).then(() => undefined);
}

export function afterSessionChanged(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: queryKeys.session });
}

/**
 * A pass was created, edited, extended, revoked or restored: the three
 * lists, every pass detail, the form data (recents, reserved codes) and
 * the Home aggregate all read passes.
 */
export function afterPassChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.passLists(tenancyId),
    queryKeys.passDetails(tenancyId),
    queryKeys.passOptions(tenancyId),
    queryKeys.home(tenancyId),
  ]);
}

/** A walk-in request was answered: the Home card and the request itself. */
export function afterWalkInAnswered(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.home(tenancyId),
    queryKeys.passLists(tenancyId),
  ]);
}

/** The list of homes changed: an invite was accepted or a membership was lost. */
export function afterTenancyChanged(queryClient: QueryClient): Promise<void> {
  return invalidateAll(queryClient, [queryKeys.tenancies(), queryKeys.me()]);
}

/**
 * The active home was switched (or lost): everything cached for the
 * previous home leaves memory, so no screen can show another home's data.
 */
export function purgeTenancy(
  queryClient: QueryClient,
  previousTenancyId: string,
): void {
  const tenancyPrefix = queryKeys.tenancy(previousTenancyId);
  void queryClient.cancelQueries({ queryKey: tenancyPrefix });
  queryClient.removeQueries({ queryKey: tenancyPrefix });
}
