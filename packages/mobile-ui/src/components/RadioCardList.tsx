import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface RadioCardListProps<OptionValue extends string> {
  /** Names the group for screen readers, e.g. "Reason". */
  accessibilityLabel: string;
  options: readonly { value: OptionValue; label: string }[];
  value: OptionValue;
  onChangeValue: (value: OptionValue) => void;
  isDisabled?: boolean;
}

const RADIO_EDGE = 22;
const RADIO_DOT_EDGE = 10;

/** Full-width radio cards: the selected one has a 2 pt green border and a filled dot. */
export function RadioCardList<OptionValue extends string>({
  accessibilityLabel,
  options,
  value,
  onChangeValue,
  isDisabled = false,
}: RadioCardListProps<OptionValue>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.list, { opacity: isDisabled ? 0.5 : 1 }]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onChangeValue(option.value)}
            style={[
              styles.card,
              {
                minHeight: theme.sizes.field,
                borderRadius: theme.radii.field,
                backgroundColor: theme.colors.surface,
                borderColor: isSelected
                  ? theme.colors.accent
                  : theme.colors.border,
                borderWidth: isSelected ? 2 : 1,
                // Keeps the text still when the border grows.
                paddingHorizontal: isSelected ? 15 : 16,
              },
            ]}
          >
            <View
              style={[
                styles.radio,
                {
                  borderRadius: theme.radii.pill,
                  borderColor: isSelected
                    ? theme.colors.accent
                    : theme.colors.textPlaceholder,
                },
              ]}
            >
              {isSelected ? (
                <View
                  style={{
                    width: RADIO_DOT_EDGE,
                    height: RADIO_DOT_EDGE,
                    borderRadius: theme.radii.pill,
                    backgroundColor: theme.colors.accent,
                  }}
                />
              ) : null}
            </View>
            <AppText
              variant="body"
              weight={isSelected ? "semiBold" : "medium"}
              style={styles.label}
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
  list: { gap: 8 },
  card: { flexDirection: "row", alignItems: "center", gap: 12 },
  radio: {
    width: RADIO_EDGE,
    height: RADIO_EDGE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  label: { flex: 1 },
});
