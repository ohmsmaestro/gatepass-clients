import * as Notifications from "expo-notifications";

/**
 * The FCM registration token of this phone, sent with every heartbeat so
 * the platform can wake the app when the realtime socket is down
 * (SYSTEM_DESIGN section 6.6). `null` when the phone has no Play services,
 * the build has no Firebase configuration, or permission was refused: the
 * 60 second poll is then the only fallback.
 */
let cachedPushToken: string | null = null;
let hasFailed = false;

export async function readPushToken(): Promise<string | null> {
  if (cachedPushToken !== null || hasFailed) {
    return cachedPushToken;
  }
  try {
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    cachedPushToken =
      typeof deviceToken.data === "string" && deviceToken.data !== ""
        ? deviceToken.data
        : null;
  } catch {
    // Asked once per run: a phone that cannot register will not start to.
    hasFailed = true;
  }
  return cachedPushToken;
}
