import { AppError } from "@gatepass/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { navigationRef } from "../../navigation/navigationRef";
import { analytics, crashReporter } from "../analytics/analytics";
import { KNOWN_ERROR_CODES } from "./knownErrorCodes";

/** Unknown codes already reported in this run, by `code` and `traceId`. */
const reportedUnknownErrors = new Set<string>();

/**
 * Notes one failed read or write (TICKETS LND-108, LND-116). Only an
 * answer from the platform counts: a transport failure (offline, timeout)
 * and an error made on the phone carry no status and are left out.
 *
 * - Every such answer is counted as `lnd_api_error` with its code and the
 *   route on screen (a route name, never a path with ids).
 * - A code this build does not know is reported through the crash
 *   reporter with its `traceId`, once; the screen still shows the
 *   server's own message (`generalErrorMessage`).
 */
export function noteApiError(thrownValue: unknown): void {
  if (!(thrownValue instanceof AppError) || thrownValue.status === undefined) {
    return;
  }
  const routeName = navigationRef.isReady()
    ? (navigationRef.getCurrentRoute()?.name ?? "unknown")
    : "unknown";
  analytics.track("lnd_api_error", {
    code: thrownValue.code,
    route: routeName,
  });
  if (KNOWN_ERROR_CODES.has(thrownValue.code)) {
    return;
  }
  const reportKey = `${thrownValue.code}:${thrownValue.traceId ?? ""}`;
  if (reportedUnknownErrors.has(reportKey)) {
    return;
  }
  reportedUnknownErrors.add(reportKey);
  crashReporter.report(thrownValue, {
    routeName,
    errorCode: thrownValue.code,
    traceId: thrownValue.traceId,
  });
}

/**
 * Watches the query and mutation caches, so every failed request of the
 * app passes `noteApiError` without a screen having to ask. Mounted once,
 * by `AppServices` in LandlordApp.tsx.
 */
export function useApiErrorReporting(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const stopWatchingQueries = queryClient
      .getQueryCache()
      .subscribe((cacheEvent) => {
        if (
          cacheEvent.type === "updated" &&
          cacheEvent.action.type === "error"
        ) {
          noteApiError(cacheEvent.action.error);
        }
      });
    const stopWatchingMutations = queryClient
      .getMutationCache()
      .subscribe((cacheEvent) => {
        if (
          cacheEvent.type === "updated" &&
          cacheEvent.action.type === "error"
        ) {
          noteApiError(cacheEvent.action.error);
        }
      });
    return () => {
      stopWatchingQueries();
      stopWatchingMutations();
    };
  }, [queryClient]);
}
