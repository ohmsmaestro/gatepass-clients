import type { StatusTone } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

export interface ChipOption<OptionValue extends string> {
  value: OptionValue;
  label: string;
  /** Shown after the label of a filter chip: "Waiting 1". */
  count?: number;
  /** Tint of the chip while it is not selected; grey when left out. */
  tone?: StatusTone;
}

interface ChipGroupProps<OptionValue extends string> {
  /** Names the group for screen readers, e.g. "Property type". */
  accessibilityLabel: string;
  options: readonly ChipOption<OptionValue>[];
  value: OptionValue;
  onChangeValue: (value: OptionValue) => void;
  isDisabled?: boolean;
}

const CHIP_HEIGHT = 40;

/**
 * Wrapping row of single-choice chips. The selected chip is ink with white
 * text; filter chips carry a live count and may be tinted by status.
 */
export function ChipGroup<OptionValue extends string>({
  accessibilityLabel,
  options,
  value,
  onChangeValue,
  isDisabled = false,
}: ChipGroupProps<OptionValue>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.group, { opacity: isDisabled ? 0.5 : 1 }]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const toneColors = option.tone
          ? theme.colors.status[option.tone]
          : null;
        const labelColor = isSelected
          ? theme.colors.surface
          : (toneColors?.text ?? theme.colors.textLabel);
        const chipLabel =
          option.count === undefined
            ? option.label
            : `${option.label} ${option.count}`;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={chipLabel}
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            hitSlop={(theme.sizes.touchTarget - CHIP_HEIGHT) / 2}
            onPress={() => onChangeValue(option.value)}
            style={[
              styles.chip,
              {
                borderRadius: theme.radii.pill,
                borderColor: isSelected
                  ? theme.colors.textPrimary
                  : toneColors
                    ? toneColors.background
                    : theme.colors.border,
                backgroundColor: isSelected
                  ? theme.colors.textPrimary
                  : (toneColors?.background ?? theme.colors.surface),
              },
            ]}
          >
            <AppText
              variant="bodySmall"
              weight="semiBold"
              style={{ color: labelColor }}
            >
              {chipLabel}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: CHIP_HEIGHT,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
});
