import { AppText, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { Pressable, StyleSheet, View } from "react-native";

export interface RadioTileOption<OptionValue extends string> {
  value: OptionValue;
  label: string;
}

interface RadioTileGridProps<OptionValue extends string> {
  /** Names the group for screen readers, e.g. "Here for". */
  accessibilityLabel: string;
  options: readonly RadioTileOption<OptionValue>[];
  value: OptionValue | null;
  onChangeValue: (value: OptionValue) => void;
  /** 2 on 84 and 92, 3 on 90. */
  columns: 2 | 3;
  /** `white`: selected tile white with dark text (84). `red`: red outline (90, 92). */
  tone: "white" | "red";
}

const TILE_GAP = 10;

/** A single-select grid of tiles with radio semantics (84, 90, 92). */
export function RadioTileGrid<OptionValue extends string>({
  accessibilityLabel,
  options,
  value,
  onChangeValue,
  columns,
  tone,
}: RadioTileGridProps<OptionValue>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={styles.grid}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const selectedStyle =
          tone === "white"
            ? {
                backgroundColor: guardDarkColors.text.primary,
                borderColor: guardDarkColors.text.primary,
              }
            : {
                backgroundColor: guardDarkColors.danger.backgroundAlternate,
                borderColor: guardDarkColors.danger.foreground,
              };
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={option.label}
            onPress={() => onChangeValue(option.value)}
            android_ripple={{ color: guardDarkColors.border.strong }}
            style={[
              styles.tile,
              {
                flexBasis: columns === 2 ? "47%" : "30%",
                minHeight: guardDarkSizes.button,
                borderRadius: theme.radii.tile,
                borderColor: guardDarkColors.border.strong,
                backgroundColor: guardDarkColors.background.card,
              },
              isSelected ? selectedStyle : null,
            ]}
          >
            <AppText
              variant="bodySmall"
              weight="bold"
              align="center"
              style={{
                color: !isSelected
                  ? guardDarkColors.text.primarySoft
                  : tone === "white"
                    ? guardDarkColors.text.onBrand
                    : guardDarkColors.danger.foreground,
              }}
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: TILE_GAP },
  tile: {
    flexGrow: 1,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 12,
    overflow: "hidden",
  },
});
