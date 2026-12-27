import type { GatepassApiClient } from "@gatepass/api-client";
import * as Notifications from "expo-notifications";
import { useMemo } from "react";
import { Platform } from "react-native";
import { useApiClient } from "../api/ApiProvider";
import { useSessionStore } from "../session/session-store";
import type {
  PushPermissionStatus,
  PushRegistrar,
  PushRegistrationResult,
} from "./push-registration";

function toPermissionStatus(
  permissions: Notifications.NotificationPermissionsStatus,
): PushPermissionStatus {
  if (permissions.granted) {
    return "granted";
  }
  return permissions.canAskAgain && permissions.status === "undetermined"
    ? "undetermined"
    : "denied";
}

/**
 * Push registrar on `expo-notifications`: asks the OS for permission, reads
 * the native FCM / APNs token and registers it with the platform
 * (`PUT /auth/devices/current/push-token`).
 *
 * Notification categories, the Android gate-request channel and the handlers
 * belong to the push foundation ticket and are not set up here.
 */
export function createExpoPushRegistrar(
  apiClient: GatepassApiClient,
): PushRegistrar {
  return {
    async readPermissionStatus() {
      return toPermissionStatus(await Notifications.getPermissionsAsync());
    },

    async canRequestPermission() {
      const permissions = await Notifications.getPermissionsAsync();
      return !permissions.granted && permissions.canAskAgain;
    },

    async requestPermission() {
      return toPermissionStatus(await Notifications.requestPermissionsAsync());
    },

    async register(): Promise<PushRegistrationResult> {
      const permissionStatus = toPermissionStatus(
        await Notifications.getPermissionsAsync(),
      );
      if (permissionStatus !== "granted") {
        return { status: "permissionDenied" };
      }
      try {
        const devicePushToken = await Notifications.getDevicePushTokenAsync();
        const deviceToken = String(devicePushToken.data);
        await apiClient.PUT("/auth/devices/current/push-token", {
          body: {
            pushToken: deviceToken,
            provider: Platform.OS === "ios" ? "APNS" : "FCM",
          },
        });
        return { status: "registered", deviceToken };
      } catch (thrownValue) {
        return {
          status: "unavailable",
          reason:
            thrownValue instanceof Error
              ? thrownValue.message
              : "The push token could not be registered.",
        };
      }
    },

    unregister: unregisterDevicePush,
  };
}

/**
 * Stops pushes to this phone: on sign-out and account deletion. The
 * contract has no call that removes a token (only `PUT
 * /auth/devices/current/push-token`); the platform drops it with the
 * session on `POST /auth/logout`. So the phone drops its own registration
 * with the OS, which invalidates the token, and clears what is in the
 * tray. Call it before the session ends. Never throws.
 */
export async function unregisterDevicePush(): Promise<void> {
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

/** The push registrar bound to the app's API client. */
export function usePushRegistrar(): PushRegistrar {
  const apiClient = useApiClient();
  return useMemo(() => createExpoPushRegistrar(apiClient), [apiClient]);
}
