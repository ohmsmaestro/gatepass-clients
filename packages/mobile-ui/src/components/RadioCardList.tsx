import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

export interface RadioCardOption<OptionValue extends string> {
  value: OptionValue;
  label: string;
  /** Grey line under the label: "Any bank · ₦50 fee · no data needed". */
  detail?: string;
  /** Icon tile before the label. */
  leading?: ReactNode;
  /** Drawn at 55% opacity and not selectable: "₦12,450 balance · not enough". */
  isDisabled?: boolean;
}

interface RadioCardListProps<OptionValue extends string> {
  /** Names the group for screen readers, e.g. "Reason". */
  accessibilityLabel: string;
  options: readonly RadioCardOption<OptionValue>[];
  value: OptionValue;
  onChangeValue: (value: OptionValue) => void;
  isDisabled?: boolean;
}

const RADIO_EDGE = 22;
const RADIO_DOT_EDGE = 10;

/**
 * Full-width radio cards: the selected one has a 2 pt green border and a
 * filled dot. A card without `detail` or `leading` keeps the dot first (a
 * reason list); with either, the dot sits at the right as on the "Pay
 * with" list.
 */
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
        const isOptionDisabled = isDisabled || option.isDisabled === true;
        const isRadioFirst =
          option.detail === undefined && option.leading === undefined;
        const radioMark = (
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
        );
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={
              option.detail ? `${option.label}. ${option.detail}` : option.label
            }
            accessibilityState={{
              selected: isSelected,
              disabled: isOptionDisabled,
            }}
            disabled={isOptionDisabled}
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
                paddingVertical: option.detail ? (isSelected ? 11 : 12) : 0,
                opacity: option.isDisabled === true ? 0.55 : 1,
              },
            ]}
          >
            {isRadioFirst ? radioMark : null}
            {option.leading}
            <View style={styles.words}>
              <AppText
                variant="body"
                weight={isSelected || !isRadioFirst ? "semiBold" : "medium"}
              >
                {option.label}
              </AppText>
              {option.detail ? (
                <AppText variant="meta" tone="secondary">
                  {option.detail}
                </AppText>
              ) : null}
            </View>
            {isRadioFirst ? null : radioMark}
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
  words: { flex: 1, gap: 2 },
});
