import { coreColors } from "@gatepass/tokens";
import { StyleSheet } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useReduceMotion } from "../accessibility";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

interface FloatingActionButtonProps {
  /** "New pass"; the plus is drawn as the icon. */
  label: string;
  icon?: IconName;
  onPress: () => void;
  /** Distance from the bottom edge of its container. */
  bottomOffset?: number;
  /** Drawn dimmed and not tappable. */
  isDisabled?: boolean;
}

/** Green pill pinned to the bottom right of a tab root, above the tab bar. */
export function FloatingActionButton({
  label,
  icon = "plus",
  onPress,
  bottomOffset = 16,
  isDisabled = false,
}: FloatingActionButtonProps) {
  const theme = useTheme();
  const isReduceMotionEnabled = useReduceMotion();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          bottom: bottomOffset,
          right: theme.spacing.screenMargin,
          minHeight: theme.sizes.primaryButton,
          borderRadius: theme.radii.pill,
          backgroundColor: theme.colors.actionBackground,
          shadowColor: coreColors.ink,
          opacity: isDisabled ? 0.4 : 1,
          transform: [
            {
              scale:
                pressed && !isReduceMotionEnabled ? theme.motion.pressScale : 1,
            },
          ],
        },
      ]}
    >
      <Icon
        name={icon}
        size={theme.sizes.iconSmall + 2}
        color={theme.colors.actionText}
      />
      <AppText
        variant="body"
        weight="bold"
        style={{ color: theme.colors.actionText }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
