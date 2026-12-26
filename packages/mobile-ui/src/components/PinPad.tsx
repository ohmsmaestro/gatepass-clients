import { APP_PIN_LENGTH } from "@gatepass/core";
import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";

const DELETE_KEY = "delete";
const BLANK_KEY = "blank";

const KEYPAD_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [BLANK_KEY, "0", DELETE_KEY],
] as const;

interface PinPadProps {
  /** Digits entered so far. */
  value: string;
  onChangeValue: (pin: string) => void;
  /** Called once when the last digit is entered. */
  onComplete?: (pin: string) => void;
  length?: number;
  error?: string;
  isDisabled?: boolean;
  /**
   * Change this number to shake the dots once (a wrong PIN). The caller
   * clears `value` at the same time.
   */
  shakeSignal?: number;
  /** Screen-reader words for the dots and the delete key. */
  enteredLabel?: string;
  deleteLabel?: string;
}

/**
 * PIN dots over a 3 × 4 keypad. The pad takes the surrounding scheme, so it
 * is lime-on-night-green on the lock screen and green-on-white in a sheet.
 */
export function PinPad({
  value,
  onChangeValue,
  onComplete,
  length = APP_PIN_LENGTH,
  error,
  isDisabled = false,
  shakeSignal = 0,
  enteredLabel = "PIN entered",
  deleteLabel = "Delete",
}: PinPadProps) {
  const theme = useTheme();
  const shakeOffset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (shakeSignal === 0) {
      return;
    }
    const shakeDistance = theme.motion.shakeDistance;
    const shakeSteps = [shakeDistance, -shakeDistance, shakeDistance, 0];
    Animated.sequence(
      shakeSteps.map((stepOffset) =>
        Animated.timing(shakeOffset, {
          toValue: stepOffset,
          duration: theme.motion.shakeStepMilliseconds,
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [shakeSignal, shakeOffset, theme.motion]);

  // The digits as of the last key press. Two keys pressed before the
  // owner has drawn the first one would otherwise both start from the same
  // `value`, and one digit would be lost.
  const latestValue = useRef(value);
  useEffect(() => {
    latestValue.current = value;
  }, [value]);

  function handleKeyPress(key: string) {
    const currentValue = latestValue.current;
    if (key === DELETE_KEY) {
      latestValue.current = currentValue.slice(0, -1);
      onChangeValue(latestValue.current);
      return;
    }
    if (currentValue.length >= length) {
      return;
    }
    const nextValue = `${currentValue}${key}`;
    latestValue.current = nextValue;
    onChangeValue(nextValue);
    if (nextValue.length === length) {
      onComplete?.(nextValue);
    }
  }

  const dotPositions = Array.from({ length }, (_, dotPosition) => dotPosition);

  return (
    <View style={styles.wrapper}>
      <Animated.View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={
          value.length === length
            ? enteredLabel
            : `${value.length} of ${length} digits entered`
        }
        style={[styles.dotRow, { transform: [{ translateX: shakeOffset }] }]}
      >
        {dotPositions.map((dotPosition) => (
          <View
            key={dotPosition}
            style={{
              width: theme.sizes.pinDot,
              height: theme.sizes.pinDot,
              borderRadius: theme.radii.pill,
              borderWidth: 1.5,
              borderColor: error
                ? theme.colors.status.deny.border
                : theme.colors.accent,
              backgroundColor:
                dotPosition < value.length
                  ? theme.colors.accent
                  : "transparent",
            }}
          />
        ))}
      </Animated.View>
      {error ? (
        <Text
          accessibilityLiveRegion="assertive"
          style={{
            color: theme.colors.status.deny.text,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.label,
            textAlign: "center",
          }}
        >
          {error}
        </Text>
      ) : null}
      <View style={styles.keypad}>
        {KEYPAD_ROWS.map((keypadRow, rowPosition) => (
          <View key={rowPosition} style={styles.keypadRow}>
            {keypadRow.map((key) =>
              key === BLANK_KEY ? (
                <View key={key} style={styles.keySlot} />
              ) : (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={key === DELETE_KEY ? deleteLabel : key}
                  disabled={isDisabled}
                  onPress={() => handleKeyPress(key)}
                  style={({ pressed }) => [
                    styles.keySlot,
                    styles.key,
                    {
                      height: theme.sizes.keypadKey,
                      borderRadius: theme.radii.card,
                      backgroundColor: pressed
                        ? theme.colors.surfaceAlternate
                        : theme.colors.surface,
                      opacity: isDisabled ? 0.5 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: theme.colors.textPrimary,
                      fontFamily: theme.fonts.numeric.semiBold,
                      fontSize: theme.fontSizes.heading,
                    }}
                  >
                    {key === DELETE_KEY ? "⌫" : key}
                  </Text>
                </Pressable>
              ),
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 20 },
  dotRow: { flexDirection: "row", justifyContent: "center", gap: 16 },
  keypad: { gap: 12 },
  keypadRow: { flexDirection: "row", gap: 12 },
  keySlot: { flex: 1 },
  key: { alignItems: "center", justifyContent: "center" },
});
