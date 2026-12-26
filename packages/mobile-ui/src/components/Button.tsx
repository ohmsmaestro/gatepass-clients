import { coreColors, statusColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useReduceMotion } from "../accessibility";
import { useTheme } from "../theme/ThemeProvider";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "destructive"
  | "destructiveOutline"
  /** Text button in the accent colour. */
  | "link"
  /** Text button in the primary text colour, e.g. on green result screens. */
  | "text";

export type ButtonDimension = "large" | "medium" | "small" | "compact";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: ButtonVariant;
  /**
   * `large` = 52 pt primary action; `medium` = 48 pt secondary action;
   * `small` = 40 pt outline button of a list row ("Resend", "Cancel") and
   * the 44 pt "Add" pill; `compact` = 32 pt inline pill ("Invite").
   */
  dimension?: ButtonDimension;
  /** `pill` rounds the ends fully: the "+ Add" pill of a large-title header. */
  shape?: "rounded" | "pill";
  isLoading?: boolean;
  isBlock?: boolean;
  leadingIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

const PILL_HEIGHT = 44;
const SMALL_HEIGHT = 40;
const COMPACT_HEIGHT = 32;

/**
 * The design's button: 52 pt high, radius 16, press scale 0.97. With
 * reduced motion on, a press does not scale the button.
 */
export function Button({
  label,
  variant = "primary",
  dimension = "large",
  shape = "rounded",
  isLoading = false,
  isBlock = true,
  leadingIcon,
  disabled,
  style,
  ...pressableProps
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = Boolean(disabled) || isLoading;
  const isReduceMotionEnabled = useReduceMotion();
  const isCondensed = dimension === "small" || dimension === "compact";

  const backgroundColor = {
    primary: theme.colors.actionBackground,
    secondary: "transparent",
    destructive: statusColors.deny.solid,
    destructiveOutline: "transparent",
    link: "transparent",
    text: "transparent",
  }[variant];

  const labelColor = {
    primary: theme.colors.actionText,
    secondary: theme.colors.textPrimary,
    // White on the red fill in every theme: the dark guard theme's
    // surface is near black, which cannot be read on red.
    destructive: coreColors.white,
    destructiveOutline: theme.colors.status.deny.text,
    link: theme.colors.accent,
    text: theme.colors.textPrimary,
  }[variant];

  const borderColor = {
    primary: "transparent",
    secondary: theme.colors.border,
    destructive: "transparent",
    destructiveOutline: theme.colors.status.deny.border,
    link: "transparent",
    text: "transparent",
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: {
            large: theme.sizes.primaryButton,
            medium: theme.sizes.secondaryButton,
            small: shape === "pill" ? PILL_HEIGHT : SMALL_HEIGHT,
            compact: COMPACT_HEIGHT,
          }[dimension],
          paddingHorizontal: isCondensed ? 14 : 20,
          borderRadius:
            shape === "pill"
              ? theme.radii.pill
              : {
                  large: theme.radii.button,
                  medium: theme.radii.button,
                  small: theme.radii.tile,
                  compact: theme.radii.small,
                }[dimension],
          backgroundColor,
          borderColor,
          opacity: isDisabled ? 0.5 : 1,
          transform: [
            {
              scale:
                pressed && !isReduceMotionEnabled ? theme.motion.pressScale : 1,
            },
          ],
          alignSelf: isBlock ? "stretch" : "flex-start",
        },
        style,
      ]}
      {...pressableProps}
    >
      {isLoading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <>
          {leadingIcon}
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
            style={[
              styles.label,
              {
                color: labelColor,
                fontFamily: theme.fonts.interface.bold,
                fontSize: isCondensed
                  ? theme.fontSizes.bodySmall
                  : theme.fontSizes.body,
              },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
  },
  label: { textAlign: "center" },
});
