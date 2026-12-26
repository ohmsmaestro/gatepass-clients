import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

interface StepperProps {
  label: string;
  /** Grey line under the label, e.g. "From your estate allocation: up to 6". */
  detail?: string;
  value: number;
  onChangeValue: (value: number) => void;
  minimum: number;
  maximum: number;
  /** "Decrease {label}" / "Increase {label}", from the app's copy catalogue. */
  decreaseAccessibilityLabel: string;
  increaseAccessibilityLabel: string;
  isDisabled?: boolean;
}

const STEP_BUTTON_EDGE = 40;

/** A label, 40 pt − and + buttons and the bold number between them. */
export function Stepper({
  label,
  detail,
  value,
  onChangeValue,
  minimum,
  maximum,
  decreaseAccessibilityLabel,
  increaseAccessibilityLabel,
  isDisabled = false,
}: StepperProps) {
  const theme = useTheme();
  const canDecrease = !isDisabled && value > minimum;
  const canIncrease = !isDisabled && value < maximum;
  const touchPadding = (theme.sizes.touchTarget - STEP_BUTTON_EDGE) / 2;

  function stepButton(
    iconName: "minus" | "plus",
    accessibilityLabel: string,
    isEnabled: boolean,
    nextValue: number,
  ) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: !isEnabled }}
        disabled={!isEnabled}
        hitSlop={touchPadding}
        onPress={() => onChangeValue(nextValue)}
        style={[
          styles.button,
          {
            borderRadius: theme.radii.tile,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            opacity: isEnabled ? 1 : 0.4,
          },
        ]}
      >
        <Icon name={iconName} size={theme.sizes.iconSmall} />
      </Pressable>
    );
  }

  return (
    <View style={[styles.row, { minHeight: theme.sizes.touchTarget }]}>
      <View style={styles.text}>
        <AppText variant="body" weight="semiBold">
          {label}
        </AppText>
        {detail ? (
          <AppText variant="meta" tone="secondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      {stepButton("minus", decreaseAccessibilityLabel, canDecrease, value - 1)}
      <AppText
        accessibilityLabel={`${label}: ${value}`}
        accessibilityLiveRegion="polite"
        align="center"
        style={[
          styles.value,
          {
            fontFamily: theme.fonts.numeric.bold,
            fontSize: theme.fontSizes.statistic - 2,
            fontVariant: ["tabular-nums"],
          },
        ]}
      >
        {value}
      </AppText>
      {stepButton("plus", increaseAccessibilityLabel, canIncrease, value + 1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  text: { flex: 1, gap: 2 },
  button: {
    width: STEP_BUTTON_EDGE,
    height: STEP_BUTTON_EDGE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  value: { minWidth: 28 },
});
