import { coreColors, lineColors, statusColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

interface RingProgressProps {
  /** Filled share of the ring, 0 to 1. */
  fraction: number;
  /** Outer diameter in points. */
  diameter?: number;
  strokeWidth?: number;
  /** `check` amber countdown, `accent` brand green, `lime` on dark cards. */
  tone?: "check" | "accent" | "lime";
  /** The text alternative, e.g. "48 seconds left". */
  accessibilityLabel: string;
  /** Centred content: the countdown or a count. */
  children?: ReactNode;
}

const RING_COLORS = {
  check: statusColors.check.solid,
  accent: coreColors.green,
  lime: coreColors.lime,
} as const;

/** Circular progress ring with centred content, e.g. the walk-in countdown. */
export function RingProgress({
  fraction,
  diameter = 56,
  strokeWidth = 4,
  tone = "check",
  accessibilityLabel,
  children,
}: RingProgressProps) {
  const radius = (diameter - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedFraction = Math.min(1, Math.max(0, fraction));
  const center = diameter / 2;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={{ width: diameter, height: diameter }}
    >
      <Svg width={diameter} height={diameter}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={lineColors.track}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={RING_COLORS[tone]}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - clampedFraction)}
          fill="none"
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <View style={styles.center}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
});
