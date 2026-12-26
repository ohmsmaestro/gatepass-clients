import { formatNaira } from "@gatepass/core";
import { AppText, SkeletonBlock, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { PowerQuote } from "../api/powerApi";
import { formatUnits } from "../model/power";

interface AmountPresetGridProps {
  amountsKobo: readonly number[];
  selectedAmountKobo: number;
  onSelectAmount: (amountKobo: number) => void;
  /** The quotes of the amounts; a tile without one shows no units. */
  quotes: readonly PowerQuote[] | undefined;
  /** The quotes are on their way: the units shimmer. */
  isLoadingQuotes: boolean;
}

/** The 2x2 radio grid of preset amounts of 46, each with "≈ 96.7 kWh". */
export function AmountPresetGrid({
  amountsKobo,
  selectedAmountKobo,
  onSelectAmount,
  quotes,
  isLoadingQuotes,
}: AmountPresetGridProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={copy.power.buy.amountHeading}
      style={styles.grid}
    >
      {amountsKobo.map((amountKobo) => {
        const isSelected = amountKobo === selectedAmountKobo;
        const quote = quotes?.find(
          (candidate) => candidate.amountKobo === amountKobo,
        );
        const unitsText = quote
          ? copy.power.buy.estimatedUnits(formatUnits(quote.estimatedKwh))
          : null;
        const amountText = formatNaira(amountKobo);
        return (
          <Pressable
            key={amountKobo}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={
              unitsText === null ? amountText : `${amountText}, ${unitsText}`
            }
            onPress={() => onSelectAmount(amountKobo)}
            style={[
              styles.tile,
              {
                borderRadius: theme.radii.button,
                borderColor: isSelected
                  ? theme.colors.accent
                  : theme.colors.border,
                backgroundColor: isSelected
                  ? theme.colors.status.allow.background
                  : theme.colors.surface,
              },
            ]}
          >
            <AppText
              style={{
                fontFamily: theme.fonts.numeric.bold,
                fontSize: theme.fontSizes.section,
                color: theme.colors.textPrimary,
              }}
            >
              {amountText}
            </AppText>
            {unitsText !== null ? (
              <AppText variant="meta" tone="secondary">
                {unitsText}
              </AppText>
            ) : isLoadingQuotes ? (
              <SkeletonBlock height={12} width={72} shape="line" />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    flexBasis: "47%",
    flexGrow: 1,
    minHeight: 72,
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1.5,
  },
});
