import { createCrashReporter } from "@gatepass/core";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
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
crashReporter.setContext({
  release: RUNNING_APP_VERSION,
  // The store build number of the binary and the over-the-air update it
  // runs (absent on the bundle the binary shipped with).
  build:
    Constants.expoConfig?.ios?.buildNumber ??
    Constants.expoConfig?.android?.versionCode?.toString() ??
    undefined,
  updateId: Updates.updateId ?? undefined,
});

/** The route on screen goes on every later report; called on each navigation. */
export function noteCrashRoute(routeName: string | undefined): void {
  crashReporter.setContext({ routeName });
}

export function reportCrash(error: unknown, componentStack?: string): void {
  crashReporter.report(error, { componentStack });
  if (__DEV__) {
    console.error("Unhandled render error", error, componentStack ?? "");
  }
}
