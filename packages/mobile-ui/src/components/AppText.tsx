import {
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
} from "react-native";
import { type Theme, useTheme } from "../theme/ThemeProvider";

export type AppTextVariant =
  | "largeTitle"
  | "flowHeading"
  | "heading"
  | "section"
  | "headerTitle"
  | "bodyLarge"
  | "body"
  | "bodySmall"
  | "label"
  | "meta"
  | "eyebrow";

export type AppTextTone =
  | "primary"
  | "secondary"
  | "label"
  | "placeholder"
  | "accent"
  | "action"
  | "allow"
  | "check"
  | "deny";

export type AppTextWeight = keyof Theme["fonts"]["interface"];

interface AppTextProps extends TextProps {
  variant?: AppTextVariant;
  tone?: AppTextTone;
  /** Overrides the weight the variant implies. */
  weight?: AppTextWeight;
  align?: TextStyle["textAlign"];
}

const VARIANT_WEIGHTS: Record<AppTextVariant, AppTextWeight> = {
  largeTitle: "bold",
  flowHeading: "bold",
  heading: "bold",
  section: "bold",
  headerTitle: "bold",
  bodyLarge: "regular",
  body: "regular",
  bodySmall: "regular",
  label: "semiBold",
  meta: "medium",
  eyebrow: "bold",
};

const LINE_HEIGHT_RATIO = 1.45;
const HEADING_LINE_HEIGHT_RATIO = 1.2;

/**
 * Manrope text in the design's type scale. Screens use this instead of a
 * bare `Text`, so sizes, weights and colours always come from the tokens.
 */
export function AppText({
  variant = "body",
  tone = "primary",
  weight,
  align,
  style,
  ...textProps
}: AppTextProps) {
  const theme = useTheme();
  const variantFontSize =
    theme.fontSizes[variant === "eyebrow" ? "meta" : variant];
  // A style may set its own size (a figure, a token). The line height
  // follows it: iPhone cuts the top and bottom off text that is taller
  // than its line, where Android lets it overflow.
  const styleFontSize = StyleSheet.flatten(style)?.fontSize;
  const fontSize =
    typeof styleFontSize === "number" ? styleFontSize : variantFontSize;
  const isHeading =
    variant === "largeTitle" ||
    variant === "flowHeading" ||
    variant === "heading" ||
    variant === "section";

  const color = {
    primary: theme.colors.textPrimary,
    secondary: theme.colors.textSecondary,
    label: theme.colors.textLabel,
    placeholder: theme.colors.textPlaceholder,
    accent: theme.colors.accent,
    action: theme.colors.actionText,
    allow: theme.colors.status.allow.text,
    check: theme.colors.status.check.text,
    deny: theme.colors.status.deny.text,
  }[tone];

  return (
    <Text
      accessibilityRole={isHeading ? "header" : undefined}
      maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
      style={[
        {
          color,
          fontFamily: theme.fonts.interface[weight ?? VARIANT_WEIGHTS[variant]],
          fontSize,
          lineHeight: Math.round(
            fontSize *
              (isHeading ? HEADING_LINE_HEIGHT_RATIO : LINE_HEIGHT_RATIO),
          ),
          textAlign: align,
        },
        isHeading ? { letterSpacing: theme.letterSpacing.heading } : null,
        variant === "eyebrow"
          ? {
              letterSpacing: theme.letterSpacing.eyebrow,
              textTransform: "uppercase",
            }
          : null,
        style,
      ]}
      {...textProps}
    />
  );
}
