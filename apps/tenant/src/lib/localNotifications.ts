import * as Notifications from "expo-notifications";

/**
 * Shows a notification from the app itself (no push), when the user has
 * allowed notifications. Never prompts and never throws: the same news is
 * also on screen.
 */
export async function showLocalNotification(
  title: string,
  body: string,
): Promise<void> {
  try {
    const permission = await Notifications.getPermissionsAsync();
    if (!permission.granted) {
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null,
    });
  } catch {
    // Not shown; the red row on Home and Passes says the same.
  }
}
