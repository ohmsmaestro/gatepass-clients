import { createGatepassApiClient } from "@gatepass/api-client";
import { useSessionStore } from "@gatepass/mobile-shell";
import { environment } from "../../../app/env";
import { CLIENT_NAME, refreshAccessToken } from "../../../app/session";
import { appVersionHeaders } from "../../../lib/appVersion";

/**
 * The delivery receipt of a push (platform SYSTEM_DESIGN section 11):
 * `POST /auth/notifications/{notificationId}/delivered`, sent the moment a
 * push reaches this phone. A push with a receipt stops the text message
 * that waits as its fallback (a walk-in request: 15 seconds); without one
 * the text goes out.
 *
 * Nothing here needs React: it is called from the notification handler
 * registered in `index.ts`, which also runs while the app is in the
 * background.
 */

const RECEIPT_TIMEOUT_MILLISECONDS = 8_000;
/** Receipts already sent in this run; the OS may hand a push over twice. */
const reportedNotificationIds = new Set<string>();

/** `data.notificationId` of a push: the inbox row it announces. Data-only device signals have none. */
function notificationIdOf(rawData: unknown): string | undefined {
  if (typeof rawData !== "object" || rawData === null) {
    return undefined;
  }
  const notificationId = (rawData as Record<string, unknown>).notificationId;
  return typeof notificationId === "string" && notificationId !== ""
    ? notificationId
    : undefined;
}

/**
 * Tells the platform the push arrived. Never throws and never blocks the
 * caller: a receipt that cannot be sent (offline, signed out) only means
 * the fallback text is sent as well. An unknown id or a second receipt is
 * answered `204` and changes nothing.
 */
export async function reportPushDelivered(rawData: unknown): Promise<void> {
  const notificationId = notificationIdOf(rawData);
  if (
    notificationId === undefined ||
    reportedNotificationIds.has(notificationId)
  ) {
    return;
  }
  reportedNotificationIds.add(notificationId);
  try {
    // A process the OS started for the push alone has no token in memory yet.
    if (
      useSessionStore.getState().accessToken === null &&
      (await refreshAccessToken()) === null
    ) {
      reportedNotificationIds.delete(notificationId);
      return;
    }
    const receiptClient = createGatepassApiClient({
      baseUrl: environment.apiUrl,
      getAccessToken: () => useSessionStore.getState().accessToken,
      refreshAccessToken,
      getDefaultHeaders: () => ({
        "X-Client": CLIENT_NAME,
        ...appVersionHeaders(),
      }),
      requestTimeoutMilliseconds: RECEIPT_TIMEOUT_MILLISECONDS,
    });
    await receiptClient.POST("/auth/notifications/{notificationId}/delivered", {
      params: { path: { notificationId } },
    });
  } catch {
    // Not delivered as far as the platform knows: the next arrival of the
    // same push may try again.
    reportedNotificationIds.delete(notificationId);
  }
}
