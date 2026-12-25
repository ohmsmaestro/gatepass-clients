import type { GatepassApiClient } from "@gatepass/api-client";
import { useSessionStore } from "@gatepass/mobile-shell";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

/**
 * Keeps the platform's copy of this phone's push token current when the OS
 * replaces it (FCM rotates tokens): `PUT /auth/devices/current/push-token`
 * with the new one. Returns the function that stops listening.
 */
export function watchPushTokenRotation(
  apiClient: GatepassApiClient,
): () => void {
  const subscription = Notifications.addPushTokenListener((devicePushToken) => {
    if (useSessionStore.getState().status === "signedOut") {
      return;
    }
    void apiClient
      .PUT("/auth/devices/current/push-token", {
        body: {
          pushToken: String(devicePushToken.data),
          provider: Platform.OS === "ios" ? "APNS" : "FCM",
        },
      })
      .catch(() => {
        // Registered again on the next launch.
      });
  });
  return () => subscription.remove();
}

/**
 * Stops pushes to this phone: on sign-out and account deletion. The
 * contract has no call that removes a token (only `PUT
 * /auth/devices/current/push-token`); the platform drops it with the
 * session on `POST /auth/logout`. So the phone drops its own registration
 * with the OS, which invalidates the token, and clears what is in the
 * tray. Call it before the session ends. Never throws.
 */
export async function unregisterPush(): Promise<void> {
  try {
    await Notifications.dismissAllNotificationsAsync();
  } catch {
    // Nothing was showing.
  }
  try {
    await Notifications.unregisterForNotificationsAsync();
  } catch {
    // Offline or never registered: the platform drops the token with the session.
  }
}
