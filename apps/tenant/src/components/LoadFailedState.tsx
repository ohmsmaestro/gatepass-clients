import { ErrorState } from "@gatepass/mobile-ui";
import { copy } from "../copy/en";
import { generalErrorMessage, toAppError } from "../lib/errors";

interface LoadFailedStateProps {
  /** What the query threw. */
  error: unknown;
  onRetryPress: () => void;
  isRetrying?: boolean;
  /** Replaces "Something went wrong", e.g. "We couldn't load your passes". */
  title?: string;
}

/**
 * A read failed and nothing is saved to show: the title with "Try again"
 * and the trace id; offline and "no longer available" get their own words
 * (SYSTEM_DESIGN section 14).
 */
export function LoadFailedState({
  error,
  onRetryPress,
  isRetrying = false,
  title = copy.states.errorTitle,
}: LoadFailedStateProps) {
  const appError = toAppError(error);
  if (appError.code === "NOT_FOUND") {
    return <ErrorState title={copy.states.notFound} />;
  }
  if (appError.code === "ACCESS_DENIED") {
    return <ErrorState title={copy.states.accessDenied} />;
  }
  if (appError.isNetworkError) {
    return (
      <ErrorState
        title={copy.states.offlineNothingSavedTitle}
        body={copy.states.offlineNothingSavedBody}
        retryLabel={copy.common.tryAgain}
        onRetryPress={onRetryPress}
        isRetrying={isRetrying}
      />
    );
  }
  return (
    <ErrorState
      title={title}
      body={
        appError.code === "UNEXPECTED_ERROR"
          ? copy.states.errorBody
          : generalErrorMessage(appError)
      }
      retryLabel={copy.common.tryAgain}
      onRetryPress={onRetryPress}
      isRetrying={isRetrying}
      traceText={
        appError.traceId ? copy.states.reference(appError.traceId) : undefined
      }
    />
  );
}
