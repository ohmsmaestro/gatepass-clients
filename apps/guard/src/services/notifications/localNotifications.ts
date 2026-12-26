import * as Notifications from "expo-notifications";
import { Platform, Vibration } from "react-native";

/**
 * Local notifications and their Android channels: the overstay alarm, the
 * incoming emergency alert and the low-battery warning. The operating
 * system delivers a scheduled notification with the screen off and the app
 * in the background, which is what stands in for exact alarms until the
 * foreground service exists (`modules/gate-service`, GRD-122).
 *
 * Nothing here throws: a phone without the notification module (a plain
 * bundle) or without permission still vibrates and shows the in-app banner.
 */
export const ALARM_CHANNEL = "gate-alarms";
export const EMERGENCY_CHANNEL = "emergency";

const ALARM_VIBRATION = [0, 400, 200, 400];
const EMERGENCY_VIBRATION = [0, 800, 300, 800, 300, 800];

let isReady = false;

/** Channels, the foreground handler and the permission. Safe to call again. */
export async function prepareLocalNotifications(channelNames: {
  alarms: string;
  emergency: string;
}): Promise<void> {
  if (isReady) {
    return;
  }
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
        name: channelNames.alarms,
        importance: Notifications.AndroidImportance.HIGH,
        // No `sound`: the channel then plays the phone's default sound.
        // ("default" is taken for a bundled file and reported missing.)
        vibrationPattern: ALARM_VIBRATION,
      });
      await Notifications.setNotificationChannelAsync(EMERGENCY_CHANNEL, {
        name: channelNames.emergency,
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: EMERGENCY_VIBRATION,
        bypassDnd: true,
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      await Notifications.requestPermissionsAsync();
    }
    isReady = true;
  } catch {
    isReady = false;
  }
}

export interface LocalNotice {
  title: string;
  body: string;
  channel: typeof ALARM_CHANNEL | typeof EMERGENCY_CHANNEL;
  /** Read back when the notice is tapped. */
  data?: Record<string, string>;
}

/** Shows a notice now and vibrates. */
export async function showNotice(notice: LocalNotice): Promise<void> {
  Vibration.vibrate(
    notice.channel === EMERGENCY_CHANNEL
      ? EMERGENCY_VIBRATION
      : ALARM_VIBRATION,
  );
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: notice.title,
        body: notice.body,
        sound: "default",
        data: notice.data ?? {},
      },
      trigger: Platform.OS === "android" ? { channelId: notice.channel } : null,
    });
  } catch {
    // The in-app banner is the fallback.
  }
}

/** Schedules a notice at a wall-clock time; resolves its id, or `null`. */
export async function scheduleNotice(
  notice: LocalNotice,
  atWallMilliseconds: number,
): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: notice.title,
        body: notice.body,
        sound: "default",
        data: notice.data ?? {},
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(atWallMilliseconds),
        ...(Platform.OS === "android" ? { channelId: notice.channel } : {}),
      },
    });
  } catch {
    return null;
  }
}

export async function cancelNotice(
  notificationId: string | null,
): Promise<void> {
  if (notificationId === null) {
    return;
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Already delivered or never scheduled.
  }
}

/** Stops a vibration pattern that is still running. */
export function stopVibration(): void {
  Vibration.cancel();
}
