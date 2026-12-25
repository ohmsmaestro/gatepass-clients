import { createCrashReporter } from "@gatepass/core";
import { RUNNING_APP_VERSION } from "./appVersion";

/**
 * The one place a crash is reported from (TEN-116). The reporter redacts
 * the message and the stack (phone numbers, codes, tokens, references)
 * and adds the release, the route and the `traceId` and `code` of an API
 * error. No vendor is chosen yet, so its transport discards the report
 * and nothing leaves the phone; a vendor is connected by passing its
 * transport here.
 */
export const crashReporter = createCrashReporter();
crashReporter.setContext({ release: RUNNING_APP_VERSION });

export function reportCrash(error: unknown, componentStack?: string): void {
  crashReporter.report(error, { componentStack });
  if (__DEV__) {
    console.error("Unhandled render error", error, componentStack ?? "");
  }
}
