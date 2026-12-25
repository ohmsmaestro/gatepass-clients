import { formatNaira } from "@gatepass/core";
import { useTheme } from "@gatepass/mobile-ui";
import { coreColors } from "@gatepass/tokens";
import { StyleSheet, Text, View } from "react-native";
import { copy } from "../../../shared/copy/en";

interface HeroAmountProps {
  amountKobo: number;
  percent: number;
}

/** "₦18,100,000" at 34 pt with the percentage in lime beside it. */
export function HeroAmount({ amountKobo, percent }: HeroAmountProps) {
  const theme = useTheme();
  return (
    <View style={styles.amountRow}>
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={{
          flexShrink: 1,
          color: theme.colors.textPrimary,
          fontFamily: theme.fonts.numeric.bold,
          fontSize: theme.fontSizes.heroAmount,
          fontVariant: ["tabular-nums"],
        }}
      >
        {formatNaira(amountKobo)}
      </Text>
      <Text
        style={{
          color: coreColors.lime,
          fontFamily: theme.fonts.numeric.bold,
          fontSize: theme.fontSizes.bodyLarge,
          fontVariant: ["tabular-nums"],
        }}
      >
        {copy.s115.percent(percent)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  amountRow: { flexDirection: "row", alignItems: "baseline", gap: 10 },
});
