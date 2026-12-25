import * as Notifications from "expo-notifications";
import { handleRealtimeMessage } from "./realtimeService";

/**
 * The push fallback (SYSTEM_DESIGN section 6.6): FCM data messages
 * `SYNC_HINT`, `SOS_RAISED`, `DEVICE_REVOKED` and `GUARD_SIGNED_OUT` mean
 * what their realtime twins mean and go through the same handler.
 *
 * This handles messages that arrive while the app is running or in the
 * background. Waking a killed app needs the headless task of the native
 * foreground service (`modules/gate-service`), which is not built yet.
 */
let subscription: { remove(): void } | null = null;

function dataOf(
  notification: Notifications.Notification,
): Record<string, unknown> {
  const data: unknown = notification.request.content.data;
  return typeof data === "object" && data !== null
    ? (data as Record<string, unknown>)
    : {};
}

export function startPushMessages(): void {
  if (subscription !== null) {
    return;
  }
  try {
    subscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const data = dataOf(notification);
        if (typeof data.type === "string") {
          handleRealtimeMessage(data.type, data, "pushHint");
        }
      },
    );
  } catch {
    subscription = null;
  }
}

export function stopPushMessages(): void {
  subscription?.remove();
  subscription = null;
}
