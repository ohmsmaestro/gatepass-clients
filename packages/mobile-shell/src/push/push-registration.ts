/**
 * Push registration (stub).
 *
 * The real registrar asks for permission with `expo-notifications`, reads
 * the FCM / APNs device token and registers it with the platform. This
 * stub fixes the interface so sign-in and settings code can be written
 * against it now.
 */

export type PushPermissionStatus = "granted" | "denied" | "undetermined";

export type PushRegistrationResult =
  | { status: "registered"; deviceToken: string }
  | { status: "permissionDenied" }
  | { status: "unavailable"; reason: string };

export interface PushRegistrar {
  readPermissionStatus(): Promise<PushPermissionStatus>;
  /** Shows the OS permission prompt when the status is `undetermined`. */
  requestPermission(): Promise<PushPermissionStatus>;
  /** Obtains the device token and registers it with the platform. */
  register(): Promise<PushRegistrationResult>;
  /** Removes this device's token on sign-out. */
  unregister(): Promise<void>;
}

export function createStubPushRegistrar(): PushRegistrar {
  return {
    async readPermissionStatus() {
      return "undetermined";
    },
    async requestPermission() {
      return "undetermined";
    },
    async register() {
      return {
        status: "unavailable",
        reason: "Push registration is not implemented yet.",
      };
    },
    async unregister() {
      // Nothing was registered.
    },
  };
}
