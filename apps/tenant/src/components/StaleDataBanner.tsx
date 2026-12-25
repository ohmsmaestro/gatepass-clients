import { formatRelativeDayAndTime } from "@gatepass/core";
import { OfflineBanner } from "@gatepass/mobile-ui";
import { copy } from "../copy/en";
import { toAppError } from "../lib/errors";

interface StaleDataBannerProps {
  /** The error of the last refresh, or `null` when it worked. */
  error: unknown;
  /** When the data on screen was fetched (`query.dataUpdatedAt`). */
  dataUpdatedAt: number;
  onRetryPress: () => void;
}

/**
 * The line above saved data when a refresh failed: "You’re offline. Showing
 * what we saved Today, 2:14 pm." without a connection, otherwise "We
 * couldn’t refresh this." with a retry. Nothing while the data is current.
 */
export function StaleDataBanner({
  error,
  dataUpdatedAt,
  onRetryPress,
}: StaleDataBannerProps) {
  if (error === null || error === undefined) {
    return null;
  }
  return (
    <OfflineBanner
      message={
        toAppError(error).isNetworkError
          ? copy.states.offlineStale(formatRelativeDayAndTime(dataUpdatedAt))
          : copy.states.refreshFailed
      }
      retryLabel={copy.common.tryAgain}
      onRetryPress={onRetryPress}
    />
  );
}
