import { formatNaira } from "@gatepass/core";
import { AppText, Icon, KeyValueCard, useTheme } from "@gatepass/mobile-ui";
import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import type { PowerPurchase } from "../api/powerApi";
import {
  maximumAttemptsOf,
  shownAttemptOf,
  totalKoboOf,
} from "../model/power";

const BOLT_BADGE_DIAMETER = 96;
const PULSE_HALF_CYCLE_MILLISECONDS = 900;
const PULSE_SCALE = 1.12;

interface PendingTokenViewProps {
  purchase: PowerPurchase;
  /** "Eko DisCo" */
  meterDiscoName: string;
}

/**
 * State B of 46: the payment went through and the token has not come yet.
 * An amber bolt pulses (still when the phone reduces motion), with the
 * live amount and attempt, and what happens if it fails.
 */
export function PendingTokenView({
  purchase,
  meterDiscoName,
}: PendingTokenViewProps) {
  const theme = useTheme();
  const pulseScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let pulse: Animated.CompositeAnimation | null = null;
    let isCancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (isReduceMotionEnabled) => {
        if (isCancelled || isReduceMotionEnabled) {
          return;
        }
        pulse = Animated.loop(
          Animated.sequence([
            Animated.timing(pulseScale, {
              toValue: PULSE_SCALE,
              duration: PULSE_HALF_CYCLE_MILLISECONDS,
              useNativeDriver: true,
            }),
            Animated.timing(pulseScale, {
              toValue: 1,
              duration: PULSE_HALF_CYCLE_MILLISECONDS,
              useNativeDriver: true,
            }),
          ]),
        );
        pulse.start();
      },
    );
    return () => {
      isCancelled = true;
      pulse?.stop();
    };
  }, [pulseScale]);

  const amberColors = theme.colors.status.check;
  const attempt = shownAttemptOf(purchase);
  const maximumAttempts = maximumAttemptsOf(purchase);

  return (
    <View style={styles.content}>
      <Animated.View
        style={[
          styles.badge,
          {
            borderRadius: theme.radii.pill,
            backgroundColor: amberColors.background,
            transform: [{ scale: pulseScale }],
          },
        ]}
      >
        <Icon name="bolt" size={44} color={amberColors.solid} />
      </Animated.View>
      <View style={styles.words} accessibilityLiveRegion="polite">
        <AppText variant="heading" align="center" accessibilityRole="header">
          {copy.power.pending.heading}
        </AppText>
        <AppText variant="body" tone="secondary" align="center">
          {copy.power.pending.body(
            meterDiscoName,
            formatNaira(totalKoboOf(purchase)),
            attempt,
            maximumAttempts,
          )}
        </AppText>
      </View>
      <View style={styles.card}>
        <KeyValueCard
          rows={[
            {
              label: copy.power.pending.paymentLabel,
              value: copy.power.pending.paymentSuccessful,
              valueTone: "allow",
            },
            {
              label: copy.power.pending.tokenLabel,
              value: copy.power.pending.tokenPending,
              valueTone: "check",
            },
            {
              label: copy.power.pending.ifItFailsLabel,
              value: copy.power.pending.refundToWallet,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: "center", gap: 24, paddingTop: 48, paddingBottom: 16 },
  badge: {
    width: BOLT_BADGE_DIAMETER,
    height: BOLT_BADGE_DIAMETER,
    alignItems: "center",
    justifyContent: "center",
  },
  words: { gap: 10 },
  card: { alignSelf: "stretch" },
});
