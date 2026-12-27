import { AppText, Banner, useTheme } from "@gatepass/mobile-ui";
import { Linking } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import { usePushRegistrar } from "@gatepass/mobile-shell/native";
import { usePushHealth } from "./usePushHealth";

/**
 * Home's warning while a gate request cannot reach this phone (TEN-113):
 * "Notifications are off. The guard will have to call you." and, in red,
 * "Gate request alerts are off on this phone. Turn on". "Turn on" shows
 * the system's permission prompt while the OS still allows it, and
 * otherwise opens the app's page in the OS settings. Draws nothing when
 * all is well.
 */
export function PushHealthBanner() {
  const theme = useTheme();
  const { pushHealth, refreshPushHealth } = usePushHealth();
  const pushRegistrar = usePushRegistrar();
  if (pushHealth === "ok") {
    return null;
  }
  const pushCopy = copy.notifications.push;
  const isGateChannelOff = pushHealth === "gateChannelOff";
  const message = isGateChannelOff
    ? pushCopy.gateChannelOff
    : pushCopy.permissionOff;
  async function turnOn() {
    try {
      if (!isGateChannelOff && (await pushRegistrar.canRequestPermission())) {
        const permissionStatus = await pushRegistrar.requestPermission();
        if (permissionStatus === "granted") {
          void pushRegistrar.register();
        }
        refreshPushHealth();
        return;
      }
    } catch {
      // The prompt could not be shown: the settings page still can.
    }
    void Linking.openSettings().catch(() => undefined);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${message} ${pushCopy.turnOn}`}
      onPress={() => {
        void turnOn();
      }}
      style={{ minHeight: theme.sizes.touchTarget }}
    >
      <Banner
        tone={isGateChannelOff ? "deny" : "check"}
        announce={isGateChannelOff ? "alert" : "status"}
      >
        <AppText variant="bodySmall" tone={isGateChannelOff ? "deny" : "check"}>
          {message}{" "}
          <AppText
            variant="bodySmall"
            weight="semiBold"
            tone={isGateChannelOff ? "deny" : "check"}
          >
            {pushCopy.turnOn}
          </AppText>
        </AppText>
      </Banner>
    </Pressable>
  );
}
