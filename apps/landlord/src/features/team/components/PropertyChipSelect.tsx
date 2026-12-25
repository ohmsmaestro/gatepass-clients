import { AppText, useTheme } from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";
import { type CaretakerPropertyOption, withToggled } from "../model/caretakers";

interface PropertyChipSelectProps {
  /** Names the group for screen readers: "Properties". */
  accessibilityLabel: string;
  properties: readonly CaretakerPropertyOption[];
  selectedPropertyIds: readonly string[];
  onChangeSelectedPropertyIds: (propertyIds: string[]) => void;
  isDisabled?: boolean;
}

const CHIP_HEIGHT = 40;

/**
 * Wrapping row of chips where any number can be chosen (138 "Properties").
 * It looks like the kit's `ChipGroup`, which allows one choice only: a
 * chosen chip is ink with white text.
 */
export function PropertyChipSelect({
  accessibilityLabel,
  properties,
  selectedPropertyIds,
  onChangeSelectedPropertyIds,
  isDisabled = false,
}: PropertyChipSelectProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[styles.group, { opacity: isDisabled ? 0.5 : 1 }]}
    >
      {properties.map((property) => {
        const isSelected = selectedPropertyIds.includes(property.id);
        return (
          <Pressable
            key={property.id}
            accessibilityRole="checkbox"
            accessibilityLabel={property.name}
            accessibilityState={{ checked: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            hitSlop={(theme.sizes.touchTarget - CHIP_HEIGHT) / 2}
            onPress={() =>
              onChangeSelectedPropertyIds(
                withToggled(selectedPropertyIds, property.id, !isSelected),
              )
            }
            style={[
              styles.chip,
              {
                borderRadius: theme.radii.pill,
                borderColor: isSelected
                  ? theme.colors.textPrimary
                  : theme.colors.border,
                backgroundColor: isSelected
                  ? theme.colors.textPrimary
                  : theme.colors.surface,
              },
            ]}
          >
            <AppText
              variant="bodySmall"
              weight="semiBold"
              style={{
                color: isSelected
                  ? theme.colors.surface
                  : theme.colors.textLabel,
              }}
            >
              {property.name}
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
