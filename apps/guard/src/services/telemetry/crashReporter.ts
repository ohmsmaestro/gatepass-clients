import { AppError } from "@gatepass/api-client";
import { writeLog } from "./telemetry";

/**
 * Crash and error reporting (SYSTEM_DESIGN section 21). The app reports
 * through this seam; the reporter behind it is local only until a crash
 * service is chosen ("decision to confirm"), at which point
 * `setCrashReporter` receives its adapter (`crashServiceAdapter.ts` builds
 * one from a few lines around the vendor's SDK) and nothing else changes.
 *
 * A reporter is given the error's class name and code and where it
 * happened, never its message or stack text from the app's side: messages
 * can quote what a guard typed. An adapter that sends stacks must scrub
 * them itself.
 */
export interface CrashContext {
  /** Where it was caught: `global`, `bootstrap`, `sync`. */
  origin: string;
  isFatal: boolean;
}

export interface CrashReporter {
  captureError(error: unknown, context: CrashContext): void;
}

/** A code for the log: the contract's code, else the error's class name. */
function errorCodeOf(error: unknown): string {
  if (error instanceof AppError) {
    return error.code;
  }
  if (error instanceof Error) {
    return error.name;
  }
  return "UNKNOWN_ERROR";
}

/** The default: one line in the local log, nothing leaves the phone. */
export const localCrashReporter: CrashReporter = {
  captureError(error, context) {
    writeLog({
      level: "error",
      component: "crash",
      code: `${context.isFatal ? "fatal" : "error"}.${errorCodeOf(error)}`,
      status: error instanceof AppError ? error.status : null,
      traceId: error instanceof AppError ? error.traceId : null,
    });
  },
};

let crashReporter: CrashReporter = localCrashReporter;

/** Puts a crash service behind the seam; `null` goes back to local only. */
export function setCrashReporter(reporter: CrashReporter | null): void {
  crashReporter = reporter ?? localCrashReporter;
}

/** Reports a handled error. Never throws. */
export function reportError(error: unknown, origin: string): void {
  try {
    crashReporter.captureError(error, { origin, isFatal: false });
  } catch {
    // A failing reporter must not take the gate down with it.
  }
}

interface GlobalErrorUtils {
  getGlobalHandler(): (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler(handler: (error: unknown, isFatal?: boolean) => void): void;
}

let isInstalled = false;

/**
 * Reports uncaught JavaScript errors, then hands them to the handler that
 * was there before (the red box in development, the crash in release).
 */
export function installCrashReporting(): void {
  const errorUtils = (globalThis as { ErrorUtils?: GlobalErrorUtils })
    .ErrorUtils;
  if (isInstalled || errorUtils === undefined) {
    return;
  }
  isInstalled = true;
  const previousHandler = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    try {
      crashReporter.captureError(error, {
        origin: "global",
        isFatal: isFatal === true,
      });
    } catch {
      // Fall through to the previous handler.
    }
    previousHandler(error, isFatal);
  });
}
