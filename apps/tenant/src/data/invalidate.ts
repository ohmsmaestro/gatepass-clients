import type { QueryClient } from "@tanstack/react-query";
import { queryKeys } from "./keys";

/**
 * Named invalidation groups. A mutation hook states its consequences in
 * one line (`afterPaymentSettled`, `afterPassChanged`, …) instead of
 * listing query keys. Groups are added with the features that need them.
 */
export function afterSessionChanged(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: queryKeys.session });
}
