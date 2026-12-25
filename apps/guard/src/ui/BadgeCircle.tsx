import { useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { type ReactNode, useEffect, useRef } from "react";
import { Animated, StyleSheet } from "react-native";

interface BadgeCircleProps {
  /** Diameter in points: 92 on 69, 96 on 72. */
  diameter: number;
  /** `green` = solid brand green; `red` = dark-red circle behind a red icon. */
  tone: "green" | "red" | "grey";
  /** Pops in once when the screen opens (the animated check of 69). */
  isAnimated?: boolean;
  children: ReactNode;
}

/** The big icon in a circle that opens a result screen (69, 72). */
export function BadgeCircle({
  diameter,
  tone,
  isAnimated = false,
  children,
}: BadgeCircleProps) {
  const theme = useTheme();
  const scale = useRef(new Animated.Value(isAnimated ? 0.6 : 1)).current;

  useEffect(() => {
    if (!isAnimated) {
      return;
    }
    Animated.spring(scale, {
      toValue: 1,
      friction: 5,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [isAnimated, scale]);

  const backgroundColor = {
    green: guardDarkColors.brand.green,
    red: guardDarkColors.danger.background,
    grey: guardDarkColors.background.card,
  }[tone];

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.circle,
        {
          width: diameter,
          height: diameter,
          borderRadius: theme.radii.pill,
          backgroundColor,
          transform: [{ scale }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
});
