import { AppText, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { GUARD_PIN_LENGTH } from "../domain/pin/weakPin";
import { GuardIcon } from "./GuardIcon";

const DELETE_KEY = "delete";
const BLANK_KEY = "blank";

/** 1–9, blank, 0 and delete in the bottom-right cell (design note OQ-03). */
const KEYPAD_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [BLANK_KEY, "0", DELETE_KEY],
] as const;

const PIN_DOT_EDGE = 16;
const KEY_GAP = 12;
const KEY_DIGIT_FONT_SIZE = 22;

interface PinEntryProps {
  /** Digits entered so far. */
  value: string;
  onChangeValue: (pin: string) => void;
  /** Shown under the dots in red: "Wrong PIN". */
  errorMessage?: string;
  isDisabled?: boolean;
  /** Change this number to shake the dots once; the owner clears `value`. */
  shakeSignal?: number;
  /** Screen-reader words: "3 of 4 digits" and "Delete". */
  digitsLabel: (enteredCount: number, length: number) => string;
  deleteLabel: string;
}

/**
 * Four PIN dots over the 3 × 4 keypad of 68, 71 and 97. Keys are 52 px
 * high with 12 px gaps; digits beyond the fourth are ignored.
 */
export function PinEntry({
  value,
  onChangeValue,
  errorMessage,
  isDisabled = false,
  shakeSignal = 0,
  digitsLabel,
  deleteLabel,
}: PinEntryProps) {
  const theme = useTheme();
  const shakeOffset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (shakeSignal === 0) {
      return;
    }
    const shakeDistance = theme.motion.shakeDistance;
    Animated.sequence(
      [shakeDistance, -shakeDistance, shakeDistance, 0].map((stepOffset) =>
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
    if (currentValue.length < GUARD_PIN_LENGTH) {
      latestValue.current = `${currentValue}${key}`;
      onChangeValue(latestValue.current);
    }
  }

  const dotPositions = Array.from(
    { length: GUARD_PIN_LENGTH },
    (_, dotPosition) => dotPosition,
  );
  const dotColor = errorMessage
    ? guardDarkColors.danger.foregroundSoft
    : guardDarkColors.brand.green;

  return (
    <View style={styles.wrapper}>
      <View style={styles.dotArea}>
        <Animated.View
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={digitsLabel(value.length, GUARD_PIN_LENGTH)}
          style={[styles.dotRow, { transform: [{ translateX: shakeOffset }] }]}
        >
          {dotPositions.map((dotPosition) => {
            const isFilled = dotPosition < value.length;
            return (
              <View
                key={dotPosition}
                style={[
                  styles.dot,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: isFilled
                      ? dotColor
                      : guardDarkColors.border.strong,
                    backgroundColor: isFilled ? dotColor : "transparent",
                  },
                ]}
              />
            );
          })}
        </Animated.View>
        <View style={styles.messageSlot}>
          {errorMessage ? (
            <AppText
              variant="label"
              weight="semiBold"
              tone="deny"
              align="center"
              accessibilityLiveRegion="assertive"
            >
              {errorMessage}
            </AppText>
          ) : null}
        </View>
      </View>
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
                  android_ripple={{ color: guardDarkColors.border.strong }}
                  style={({ pressed }) => [
                    styles.keySlot,
                    styles.key,
                    {
                      height: guardDarkSizes.keypadKey,
                      borderRadius: theme.radii.button,
                      borderColor: guardDarkColors.border.subtle,
                      backgroundColor: pressed
                        ? guardDarkColors.border.strong
                        : guardDarkColors.background.card,
                      opacity: isDisabled ? 0.5 : 1,
                    },
                  ]}
                >
                  {key === DELETE_KEY ? (
                    <GuardIcon
                      name="backspace"
                      color={guardDarkColors.text.secondary}
                    />
                  ) : (
                    <AppText
                      style={{
                        fontFamily: theme.fonts.numeric.semiBold,
                        fontSize: KEY_DIGIT_FONT_SIZE,
                        lineHeight: KEY_DIGIT_FONT_SIZE + 6,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {key}
                    </AppText>
                  )}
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
  wrapper: { gap: 16 },
  dotArea: { gap: 8 },
  dotRow: { flexDirection: "row", justifyContent: "center", gap: 18 },
  dot: { width: PIN_DOT_EDGE, height: PIN_DOT_EDGE, borderWidth: 2 },
  messageSlot: { minHeight: 20 },
  keypad: { gap: KEY_GAP },
  keypadRow: { flexDirection: "row", gap: KEY_GAP },
  keySlot: { flex: 1 },
  key: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "hidden",
  },
});
