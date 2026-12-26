import { formatCountdown } from "@gatepass/core";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface ResendRowProps {
  /** Whole seconds until a new code may be requested; 0 = may resend now. */
  secondsLeft: number;
  /** Builds the waiting text from the `m:ss` countdown: "Resend in 0:31". */
  waitingLabel: (countdown: string) => string;
  /** The active link once the countdown ends: "Resend code". */
  resendLabel: string;
  onResendPress: () => void;
  /** Text before the countdown or link: "Didn’t get it?". */
  leadingText?: string;
  /** Second delivery channel at the right: "Send by WhatsApp". */
  alternateLabel?: string;
  onAlternatePress?: () => void;
  isBusy?: boolean;
}

/**
 * The row under a one-time code: a countdown that becomes "Resend code",
 * and an optional other channel.
 */
export function ResendRow({
  secondsLeft,
  waitingLabel,
  resendLabel,
  onResendPress,
  leadingText,
  alternateLabel,
  onAlternatePress,
  isBusy = false,
}: ResendRowProps) {
  const theme = useTheme();
  const isWaiting = secondsLeft > 0;

  return (
    <View style={[styles.row, { minHeight: theme.sizes.touchTarget }]}>
      <View style={styles.resend}>
        {leadingText ? (
          <AppText variant="bodySmall" tone="secondary">
            {leadingText}{" "}
          </AppText>
        ) : null}
        {isWaiting ? (
          <AppText
            variant="bodySmall"
            weight={leadingText ? "bold" : "medium"}
            tone={leadingText ? "primary" : "secondary"}
            // The countdown is not announced every second.
            accessibilityLiveRegion="none"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {waitingLabel(formatCountdown(secondsLeft))}
          </AppText>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isBusy, busy: isBusy }}
            disabled={isBusy}
            onPress={onResendPress}
            style={[styles.link, { minHeight: theme.sizes.touchTarget }]}
          >
            <AppText variant="bodySmall" weight="bold" tone="accent">
              {resendLabel}
            </AppText>
          </Pressable>
        )}
      </View>
      {alternateLabel && onAlternatePress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isBusy, busy: isBusy }}
          disabled={isBusy}
          onPress={onAlternatePress}
          style={[styles.link, { minHeight: theme.sizes.touchTarget }]}
        >
          <AppText variant="bodySmall" weight="bold" tone="accent">
            {alternateLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  resend: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  link: { justifyContent: "center" },
});
