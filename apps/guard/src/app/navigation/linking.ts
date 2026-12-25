import type { GuardRouteName } from "./routes";

/** Push data-message types the gate phone handles (guard ARCHITECTURE section 1). */
export type GuardPushType =
  "SYNC_HINT" | "SOS_RAISED" | "DEVICE_REVOKED" | "GUARD_SIGNED_OUT";

/**
 * Notification → route mapping. `null` means the message is handled in the
 * background without opening a screen.
 */
export const pushTypeRoutes: Record<GuardPushType, GuardRouteName | null> = {
  SYNC_HINT: null,
  SOS_RAISED: "SosIncoming",
  DEVICE_REVOKED: "GuardActivate",
  GUARD_SIGNED_OUT: "GuardLogin",
};
