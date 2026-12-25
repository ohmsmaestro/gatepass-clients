import { formatRelativeDayAndTime } from "@gatepass/core";
import { OfflineBanner } from "@gatepass/mobile-ui";
import { toAppError } from "../api/errors";
import { copy } from "../copy/en";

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
  if (toAppError(error).isNetworkError) {
    return (
      <OfflineBanner
        message={copy.states.offlineStale(
          formatRelativeDayAndTime(dataUpdatedAt),
        )}
        retryLabel={copy.common.tryAgain}
        onRetryPress={onRetryPress}
      />
    );
  }
  return (
    <OfflineBanner
      message={copy.states.refreshFailed}
      retryLabel={copy.common.tryAgain}
      onRetryPress={onRetryPress}
    />
  );
}
