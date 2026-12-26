import { type PressableProps, StyleSheet } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useReduceMotion } from "../accessibility";
import { useTheme } from "../theme/ThemeProvider";
import { Icon, type IconName } from "./Icon";

interface IconButtonProps extends Omit<PressableProps, "children" | "style"> {
  icon: IconName;
  /** Read by screen readers; the button shows no text. */
  accessibilityLabel: string;
  /** `surface` = round white button; `plain` = icon only. */
  variant?: "surface" | "plain";
}

/** Round 44 pt icon button with a 48 pt touch area. */
export function IconButton({
  icon,
  variant = "surface",
  disabled,
  ...pressableProps
}: IconButtonProps) {
  const theme = useTheme();
  const isReduceMotionEnabled = useReduceMotion();
  const touchPadding = (theme.sizes.touchTarget - theme.sizes.iconButton) / 2;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={touchPadding}
      style={({ pressed }) => [
        styles.button,
        {
          width: theme.sizes.iconButton,
          height: theme.sizes.iconButton,
          borderRadius: theme.radii.pill,
          backgroundColor:
            variant === "surface" ? theme.colors.surface : "transparent",
          borderColor:
            variant === "surface" ? theme.colors.border : "transparent",
          opacity: disabled ? 0.5 : 1,
          transform: [
            {
              scale:
                pressed && !isReduceMotionEnabled ? theme.motion.pressScale : 1,
            },
          ],
        },
      ]}
      {...pressableProps}
    >
      <Icon name={icon} size={theme.sizes.icon - 4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: "center", justifyContent: "center", borderWidth: 1 },
});
