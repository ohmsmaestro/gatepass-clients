import { createSessionRefresher } from "@gatepass/mobile-shell";
import { environment } from "./env";

/** `X-Client` value the platform sees for this app. */
export const CLIENT_NAME = "landlord-app";

/**
 * The one token refresher of the app. `ApiProvider` uses it when a request
 * answers `AUTH_TOKEN_EXPIRED`, and the splash screen uses it to restore
 * the session at start-up.
 */
export const refreshAccessToken = createSessionRefresher({
  baseUrl: environment.apiUrl,
  clientName: CLIENT_NAME,
});
