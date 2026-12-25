import { useApiClient } from "@gatepass/mobile-shell";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAppConfigCheck } from "../lib/appVersion";
import { noteRequestError, reportUnhandledError } from "../lib/globalErrors";

/**
 * Wires the global error handler (TEN-119) to the query and mutation
 * caches, and keeps the minimum supported version current. Renders nothing.
 *
 * Every failed read or write passes `noteRequestError` (update screen,
 * `me` re-read). A toast is raised only for a mutation that asks for it
 * with `meta: { reportsErrors: true }`: most screens name their errors
 * inline through `mutate(..., { onError })`, which the cache cannot see, so
 * toasting every failure here would say the same thing twice. Failed reads
 * never toast: the screen draws its error state with a retry.
 */
export function GlobalErrorHandling() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  useAppConfigCheck();

  useEffect(() => {
    const stopWatchingQueries = queryClient
      .getQueryCache()
      .subscribe((cacheEvent) => {
        if (
          cacheEvent.type === "updated" &&
          cacheEvent.action.type === "error"
        ) {
          noteRequestError(cacheEvent.action.error, apiClient);
        }
      });
    const stopWatchingMutations = queryClient
      .getMutationCache()
      .subscribe((cacheEvent) => {
        if (
          cacheEvent.type !== "updated" ||
          cacheEvent.action.type !== "error"
        ) {
          return;
        }
        noteRequestError(cacheEvent.action.error, apiClient);
        if (cacheEvent.mutation.meta?.reportsErrors === true) {
          const failedMutation = cacheEvent.mutation;
          void reportUnhandledError(cacheEvent.action.error, apiClient, () => {
            // "Try again": the same write with the same variables.
            void failedMutation
              .execute(failedMutation.state.variables)
              .catch(() => undefined);
          });
        }
      });
    return () => {
      stopWatchingQueries();
      stopWatchingMutations();
    };
  }, [apiClient, queryClient]);

  return null;
}
