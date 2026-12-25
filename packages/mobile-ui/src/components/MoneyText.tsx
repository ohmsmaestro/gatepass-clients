import { formatNaira, formatNairaCompact } from "@gatepass/core";
import { Text, type TextProps } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface MoneyTextProps extends Omit<TextProps, "children"> {
  /** Integer kobo, as sent by the API. */
  amountKobo: number;
  /** `₦1.8m` form, only where the design draws it. */
  isCompact?: boolean;
  dimension?: "hero" | "large" | "medium" | "small";
}

/** Naira amount in Space Grotesk with tabular numerals: `₦1,800,000`. */
export function MoneyText({
  amountKobo,
  isCompact = false,
  dimension = "medium",
  style,
  ...textProps
}: MoneyTextProps) {
  const theme = useTheme();
  const fontSize = {
    hero: theme.fontSizes.heroAmount,
    large: theme.fontSizes.statistic,
    medium: theme.fontSizes.bodyLarge,
    small: theme.fontSizes.label,
  }[dimension];

  return (
    <Text
      style={[
        {
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.numeric.semiBold,
          fontVariant: ["tabular-nums"],
          fontSize,
        },
        style,
      ]}
      {...textProps}
    >
      {isCompact ? formatNairaCompact(amountKobo) : formatNaira(amountKobo)}
    </Text>
  );
}
