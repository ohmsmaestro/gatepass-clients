import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import { PUSH_CHANNELS } from "./pushChannels";

/**
 * Whether a gate request can reach this phone: `permissionDenied` when
 * notifications are off for the app, `gateChannelOff` when the Android
 * "Gate requests" channel was switched off in the OS settings.
 */
export type PushHealth = "ok" | "permissionDenied" | "gateChannelOff";

async function readPushHealth(): Promise<PushHealth> {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    // Not asked yet is not a warning: the primer (12) asks.
    return permission.canAskAgain &&
      permission.status === Notifications.PermissionStatus.UNDETERMINED
      ? "ok"
      : "permissionDenied";
  }
  if (Platform.OS === "android") {
    const gateChannel = await Notifications.getNotificationChannelAsync(
      PUSH_CHANNELS.gateRequests,
    );
    if (
      gateChannel !== null &&
      gateChannel.importance === Notifications.AndroidImportance.NONE
    ) {
      return "gateChannelOff";
    }
  }
  return "ok";
}

/**
 * Push health for the Home banners (TEN-113). Read at mount and every
 * time the app comes back to the front, since the switch is in the OS
 * settings.
 */
export function usePushHealth(): {
  pushHealth: PushHealth;
  refreshPushHealth: () => void;
} {
  const [pushHealth, setPushHealth] = useState<PushHealth>("ok");

  const refresh = useCallback(() => {
    void readPushHealth()
      .then(setPushHealth)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active") {
        refresh();
      }
    });
    return () => subscription.remove();
  }, [refresh]);

  return { pushHealth, refreshPushHealth: refresh };
}
