import { AppText, Banner, useTheme } from "@gatepass/mobile-ui";
import { Linking } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import { usePushHealth } from "./usePushHealth";

/**
 * Home's warning while a gate request cannot reach this phone (TEN-113):
 * "Notifications are off. The guard will have to call you." and, in red,
 * "Gate request alerts are off on this phone. Turn on". Both open the
 * app's page in the OS settings. Draws nothing when all is well.
 */
export function PushHealthBanner() {
  const theme = useTheme();
  const pushHealth = usePushHealth();
  if (pushHealth === "ok") {
    return null;
  }
  const pushCopy = copy.notifications.push;
  const isGateChannelOff = pushHealth === "gateChannelOff";
  const message = isGateChannelOff
    ? pushCopy.gateChannelOff
    : pushCopy.permissionOff;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${message} ${pushCopy.turnOn}`}
      onPress={() => {
        void Linking.openSettings().catch(() => undefined);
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
