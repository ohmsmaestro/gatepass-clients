import { type PressableProps, StyleSheet } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText, type AppTextVariant } from "./AppText";

interface TextLinkProps extends Omit<PressableProps, "children" | "style"> {
  /** Ordinary words before the link: "New here?". */
  leadingText?: string;
  /** The bold, tappable words: "Join with your invite". */
  label: string;
  variant?: AppTextVariant;
  align?: "left" | "center" | "right";
}

/**
 * A sentence that ends in a link. The whole line is the touch target, so it
 * is 48 pt high however short the bold words are.
 */
export function TextLink({
  leadingText,
  label,
  variant = "bodySmall",
  align = "center",
  disabled,
  ...pressableProps
}: TextLinkProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={leadingText ? `${leadingText} ${label}` : label}
      disabled={disabled}
      style={[
        styles.link,
        {
          minHeight: theme.sizes.touchTarget,
          alignSelf:
            align === "center"
              ? "center"
              : align === "right"
                ? "flex-end"
                : "flex-start",
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      {...pressableProps}
    >
      <AppText variant={variant} tone="secondary" align={align}>
        {leadingText ? `${leadingText} ` : null}
        <AppText variant={variant} weight="bold" tone="accent">
          {label}
        </AppText>
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { justifyContent: "center" },
});
