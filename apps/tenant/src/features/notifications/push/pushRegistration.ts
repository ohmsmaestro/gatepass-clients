/**
 * Push registration upkeep, shared with the landlord app
 * (`@gatepass/mobile-shell`): the token is kept current when the OS
 * rotates it, and the phone drops its registration before sign-out and
 * account deletion (TEN-113).
 */
export {
  unregisterDevicePush as unregisterPush,
  watchPushTokenRotation,
} from "@gatepass/mobile-shell/native";
