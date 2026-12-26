// 72 · Device locked (GuardLocked.dc.html)
import {
  AppText,
  Button,
  Icon,
  Screen,
  useCountdown,
  useTheme,
} from "@gatepass/mobile-ui";
import { formatCountdown } from "@gatepass/core";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { goToSignIn } from "../../../app/navigation/transitions";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { refreshLockout } from "../../../services/session/lockoutService";
import { openDialler } from "../../../services/telephony/dial";
import { useDeviceStore } from "../../../state/deviceStore";
import { useLockoutStore } from "../../../state/lockoutStore";
import { BadgeCircle } from "../../../ui/BadgeCircle";

const BADGE_DIAMETER = 96;
const LOCK_ICON_SIZE = 44;
const SECONDS_PER_MINUTE = 60;

/**
 * Lockout after three wrong PINs. The lock is on the phone, not on one
 * guard: 60 seconds, doubling with each further lock up to 15 minutes. It
 * survives an app kill and a reboot, and moving the phone's clock forward
 * does not shorten it. At 0:00 the app returns to the sign-in screen.
 *
 * There is no guard session here, so "Call estate office" uses the system
 * dialler with the estate office number.
 */
export function GuardLocked() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const lockedUntilMilliseconds = useLockoutStore(
    (lockout) => lockout.lockedUntilMilliseconds,
  );
  const lockDurationSeconds = useLockoutStore(
    (lockout) => lockout.lockDurationSeconds,
  );
  const officePhone = useDeviceStore(
    (device) => device.estate?.officePhone ?? null,
  );
  const secondsLeft = useCountdown(lockedUntilMilliseconds);
  const [callMessage, setCallMessage] = useState<string | undefined>(undefined);
  useHardwareBack();

  // The countdown on screen is only a display. When it ends, the stored
  // deadline is checked against the monotonic clock before the phone opens.
  useEffect(() => {
    if (secondsLeft > 0) {
      return;
    }
    let isCurrent = true;
    void refreshLockout().then((isStillLocked) => {
      if (isCurrent && !isStillLocked) {
        goToSignIn(navigation);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [secondsLeft, lockedUntilMilliseconds, navigation]);

  const lockMinutes = Math.round(
    (lockDurationSeconds ?? SECONDS_PER_MINUTE) / SECONDS_PER_MINUTE,
  );
  const countdownText = formatCountdown(secondsLeft);

  async function handleCallPress() {
    const hasOpened = officePhone !== null && (await openDialler(officePhone));
    setCallMessage(hasOpened ? undefined : copy.common.cannotOpenDialler);
  }

  return (
    <Screen isScrollable={false} contentStyle={styles.content}>
      <View style={styles.centre}>
        <BadgeCircle diameter={BADGE_DIAMETER} tone="red">
          <Icon
            name="lock"
            size={LOCK_ICON_SIZE}
            color={guardDarkColors.danger.foreground}
          />
        </BadgeCircle>
        <AppText variant="flowHeading" align="center">
          {copy.locked.heading}
        </AppText>
        <AppText tone="secondary" align="center">
          {lockMinutes <= 1
            ? copy.locked.bodyOneMinute
            : copy.locked.bodyMinutes(lockMinutes)}
        </AppText>
        <AppText
          accessibilityRole="timer"
          accessibilityLabel={copy.locked.countdownLabel(countdownText)}
          style={[
            styles.countdown,
            {
              fontFamily: theme.fonts.numeric.bold,
              fontVariant: ["tabular-nums"],
              fontSize: theme.fontSizes.verdictWord,
              lineHeight: theme.fontSizes.verdictWord + 8,
            },
          ]}
        >
          {countdownText}
        </AppText>
      </View>
      {callMessage ? (
        <AppText variant="label" tone="check" align="center">
          {callMessage}
        </AppText>
      ) : null}
      <Button
        variant="secondary"
        label={copy.common.callEstateOffice}
        onPress={() => void handleCallPress()}
        style={{ backgroundColor: guardDarkColors.background.card }}
      />
      <Button
        variant="link"
        label={copy.locked.backToSignIn}
        onPress={() => goToSignIn(navigation)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingTop: 24, paddingBottom: 28 },
  centre: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  countdown: { fontVariant: ["tabular-nums"], marginTop: 8 },
});
