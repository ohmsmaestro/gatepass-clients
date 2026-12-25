import { Text, type TextProps } from "react-native";
import { spellOutCode } from "../accessibility";
import { useTheme } from "../theme/ThemeProvider";

interface CodeTextProps extends Omit<TextProps, "children"> {
  /** Already formatted with `@gatepass/core`, e.g. `482 913` or `PLM-4K7Q`. */
  code: string;
  dimension?: "large" | "medium";
}

/** Gate codes, invite codes and tokens: Space Grotesk, tabular, wide tracking. */
export function CodeText({
  code,
  dimension = "large",
  style,
  ...textProps
}: CodeTextProps) {
  const theme = useTheme();
  return (
    <Text
      accessibilityLabel={spellOutCode(code)}
      style={[
        {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.numeric.bold,
          fontVariant: ["tabular-nums"],
          fontSize:
            dimension === "large"
              ? theme.fontSizes.gateCode
              : theme.fontSizes.heading,
          letterSpacing: theme.letterSpacing.code,
        },
        style,
      ]}
      {...textProps}
    >
      {code}
    </Text>
  );
}
