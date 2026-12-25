import type { ApiError } from "@/api/client/request";
import { analyticsRouteOf, track } from "./track";

/**
 * Error-tracking seam (EST-021, estate SYSTEM_DESIGN 15.5). The console
 * reports API errors, error-boundary catches and unhandled errors here;
 * the adapter forwards them to the tracker once one is chosen and
 * `VITE_ERROR_DSN` is set. Until then nothing leaves the browser and no
 * vendor SDK is loaded. Reports carry the code, the trace id, the route
 * and the release; request and response bodies are never attached.
 */
export interface ErrorReport {
  /** Platform or console error code, or `UNHANDLED` for a thrown error. */
  code: string;
  /** The platform's trace id, to find the request in its logs. */
  traceId?: string;
  status?: number;
  /** The route, with record ids removed. */
  route: string;
  /** `VITE_APP_VERSION`: the git SHA of the build. */
  release: string;
  /** Where it was caught: a panel, a toast, a route boundary, the window. */
  source: "panel" | "toast" | "boundary" | "window";
  /** Name and stack of a thrown error; never a server message. */
  errorName?: string;
  stack?: string;
}

/** What a tracker must implement to receive the console's reports. */
export interface ErrorTrackingAdapter {
  report: (errorReport: ErrorReport) => void;
}

export const IS_ERROR_TRACKING_ENABLED = Boolean(
  import.meta.env.VITE_ERROR_DSN,
);

const RELEASE = import.meta.env.VITE_APP_VERSION ?? "dev";
const UNHANDLED_CODE = "UNHANDLED";
const UNKNOWN_CODE = "UNKNOWN";

let errorTrackingAdapter: ErrorTrackingAdapter | null = null;
let isListeningToWindow = false;

function send(errorReport: ErrorReport): void {
  if (!IS_ERROR_TRACKING_ENABLED || !errorTrackingAdapter) {
    return;
  }
  try {
    errorTrackingAdapter.report(errorReport);
  } catch {
    // A tracker failure is never the user's problem.
  }
}

function currentRoute(): string {
  return analyticsRouteOf(window.location.pathname);
}

/**
 * An error the user was shown, on a panel or a toast: recorded as the
 * analytics event `error_shown{code, route, traceId}` and reported to the
 * tracker with its trace id.
 */
export function reportShownError(
  error: Pick<ApiError, "code" | "traceId" | "status"> | null | undefined,
  source: "panel" | "toast",
): void {
  const code = error?.code ?? UNKNOWN_CODE;
  track("error_shown", { code, traceId: error?.traceId });
  send({
    code,
    traceId: error?.traceId,
    status: error?.status,
    route: currentRoute(),
    release: RELEASE,
    source,
  });
}

/** An error that was thrown: an error-boundary catch or an unhandled one. */
export function reportThrownError(
  thrownError: unknown,
  source: "boundary" | "window",
): void {
  const isError = thrownError instanceof Error;
  track("error_shown", { code: UNHANDLED_CODE });
  send({
    code: UNHANDLED_CODE,
    route: currentRoute(),
    release: RELEASE,
    source,
    errorName: isError ? thrownError.name : typeof thrownError,
    stack: isError ? thrownError.stack : undefined,
  });
}

/**
 * Installs the tracker's adapter and starts listening for unhandled
 * errors and rejections. Ignored while `VITE_ERROR_DSN` is not set.
 */
export function setErrorTrackingAdapter(
  adapter: ErrorTrackingAdapter | null,
): void {
  errorTrackingAdapter = IS_ERROR_TRACKING_ENABLED ? adapter : null;
  if (!errorTrackingAdapter || isListeningToWindow) {
    return;
  }
  isListeningToWindow = true;
  window.addEventListener("error", (errorEvent) =>
    reportThrownError(errorEvent.error, "window"),
  );
  window.addEventListener("unhandledrejection", (rejectionEvent) =>
    reportThrownError(rejectionEvent.reason, "window"),
  );
}
