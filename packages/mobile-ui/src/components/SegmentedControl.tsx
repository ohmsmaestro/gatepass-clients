import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

export interface SegmentedControlOption<OptionValue extends string> {
  value: OptionValue;
  label: string;
}

interface SegmentedControlProps<OptionValue extends string> {
  /** Names the group for screen readers, e.g. "Account type". */
  accessibilityLabel: string;
  options: readonly SegmentedControlOption<OptionValue>[];
  value: OptionValue;
  onChangeValue: (value: OptionValue) => void;
  isDisabled?: boolean;
}

/** Grey track with a white pill on the selected option, announced as tabs. */
export function SegmentedControl<OptionValue extends string>({
  accessibilityLabel,
  options,
  value,
  onChangeValue,
  isDisabled = false,
}: SegmentedControlProps<OptionValue>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.track,
        {
          minHeight: theme.sizes.segmentedControl,
          borderRadius: theme.radii.button,
          backgroundColor: theme.colors.status.neutral.background,
          opacity: isDisabled ? 0.5 : 1,
        },
      ]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onChangeValue(option.value)}
            style={[
              styles.option,
              {
                borderRadius: theme.radii.tile,
                backgroundColor: isSelected
                  ? theme.colors.surface
                  : "transparent",
              },
            ]}
          >
            <AppText
              variant="bodySmall"
              weight={isSelected ? "bold" : "semiBold"}
              tone={isSelected ? "primary" : "secondary"}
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
  track: { flexDirection: "row", padding: 4, gap: 4 },
  option: { flex: 1, alignItems: "center", justifyContent: "center" },
});
