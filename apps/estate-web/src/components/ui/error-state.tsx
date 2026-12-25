import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useEffect } from "react";
import { reportShownError } from "@/utils/functions/error-tracking";
import Button from "./button";

interface ErrorStateProps {
  /** What could not be loaded, as a sentence. */
  message: string;
  onRetry: () => void;
  /** The platform's trace id of the failed request, for a support call. */
  traceId?: string;
  /** The error's code, for the error report (`error_shown`). */
  code?: string;
}

/** A region that could not be loaded: the reason and "Try again". */
export const ErrorState = ({
  message,
  onRetry,
  traceId,
  code,
}: ErrorStateProps) => {
  useEffect(() => {
    reportShownError({ code, traceId }, "panel");
  }, [code, traceId]);

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 px-5 py-10 text-center"
    >
      <span className="inline-flex h-9 w-9 items-center justify-center rounded bg-danger-bg text-danger-fg">
        <ExclamationTriangleIcon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="max-w-[360px] text-base text-content-secondary">
        {message}
      </p>
      <Button variant="outline" dimension="md" onClick={onRetry}>
        Try again
      </Button>
      {traceId ? (
        <p className="font-figure text-tiny text-content-muted">
          Reference {traceId}
        </p>
      ) : null}
    </div>
  );
};
