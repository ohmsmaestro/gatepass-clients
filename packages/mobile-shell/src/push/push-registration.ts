/**
 * Push registration.
 *
 * The registrar asks for permission, reads the FCM / APNs device token and
 * registers it with the platform. The implementation on
 * `expo-notifications` is `createExpoPushRegistrar`
 * (`@gatepass/mobile-shell/native`); the stub below stands in where the
 * native module is absent.
 */

export type PushPermissionStatus = "granted" | "denied" | "undetermined";

export type PushRegistrationResult =
  | { status: "registered"; deviceToken: string }
  | { status: "permissionDenied" }
  | { status: "unavailable"; reason: string };

export interface PushRegistrar {
  readPermissionStatus(): Promise<PushPermissionStatus>;
  /**
   * Whether the OS would still show its permission prompt. Android 13 and
   * later report a permission that was never asked for as `denied`, so
   * the status alone cannot tell "never asked" from "refused for good".
   */
  canRequestPermission(): Promise<boolean>;
  /** Shows the OS permission prompt when it can still be shown. */
  requestPermission(): Promise<PushPermissionStatus>;
  /** Obtains the device token and registers it with the platform. */
  register(): Promise<PushRegistrationResult>;
  /**
   * Removes this device's registration with the OS and clears the tray;
   * called before sign-out and account deletion.
   */
  unregister(): Promise<void>;
}

export function createStubPushRegistrar(): PushRegistrar {
  return {
    async readPermissionStatus() {
      return "undetermined";
    },
    async canRequestPermission() {
      return true;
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
