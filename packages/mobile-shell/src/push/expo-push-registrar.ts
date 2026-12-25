import type { GatepassApiClient } from "@gatepass/api-client";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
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

    async unregister() {
      // The platform drops the token with the session on `POST /auth/logout`.
    },
  };
}
