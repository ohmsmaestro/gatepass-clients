import { statusColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type ViewStyle,
} from "react-native";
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

export type ButtonDimension = "large" | "medium";

interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: ButtonVariant;
  /** `large` = 52 pt primary action; `medium` = 48 pt secondary action. */
  dimension?: ButtonDimension;
  isLoading?: boolean;
  isBlock?: boolean;
  leadingIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** The design's button: 52 pt high, radius 16, press scale 0.97. */
export function Button({
  label,
  variant = "primary",
  dimension = "large",
  isLoading = false,
  isBlock = true,
  leadingIcon,
  disabled,
  style,
  ...pressableProps
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = Boolean(disabled) || isLoading;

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
    destructive: theme.colors.surface,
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
          minHeight:
            dimension === "large"
              ? theme.sizes.primaryButton
              : theme.sizes.secondaryButton,
          borderRadius: theme.radii.button,
          backgroundColor,
          borderColor,
          opacity: isDisabled ? 0.5 : 1,
          transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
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
            style={[
              styles.label,
              {
                color: labelColor,
                fontFamily: theme.fonts.interface.bold,
                fontSize: theme.fontSizes.body,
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
    paddingHorizontal: 20,
    borderWidth: 1,
  },
  label: { textAlign: "center" },
});
