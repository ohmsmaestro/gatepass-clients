import { AppText, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GuardIcon } from "../GuardIcon";

const CLEAR_KEY = "clear";
const DELETE_KEY = "delete";

/** 1–9, then Clear, 0 and delete (74, code mode). */
const KEYPAD_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [CLEAR_KEY, "0", DELETE_KEY],
] as const;

const KEY_GAP = 10;
const SLOT_HEIGHT = 56;
const KEY_DIGIT_FONT_SIZE = 22;

interface CodeKeypadProps {
  /** Digits entered so far. */
  value: string;
  length: number;
  onChangeValue: (code: string) => void;
  /** Screen-reader words. */
  codeLabel: string;
  clearLabel: string;
  deleteLabel: string;
}

/**
 * Six code slots over a 3 × 4 keypad. The phone keyboard never opens: the
 * keys are large enough for a guard standing at a car window.
 */
export function CodeKeypad({
  value,
  length,
  onChangeValue,
  codeLabel,
  clearLabel,
  deleteLabel,
}: CodeKeypadProps) {
  const theme = useTheme();

  // The digits as of the last key press: two keys pressed before the
  // owner has drawn the first would otherwise lose a digit.
  const latestValue = useRef(value);
  useEffect(() => {
    latestValue.current = value;
  }, [value]);

  function handleKey(key: string) {
    const currentValue = latestValue.current;
    if (key === CLEAR_KEY) {
      latestValue.current = "";
    } else if (key === DELETE_KEY) {
      latestValue.current = currentValue.slice(0, -1);
    } else if (currentValue.length < length) {
      latestValue.current = `${currentValue}${key}`;
    } else {
      return;
    }
    onChangeValue(latestValue.current);
  }

  return (
    <View style={styles.keypad}>
      <View
        accessible
        accessibilityLabel={`${codeLabel}: ${value.split("").join(" ")}`}
        accessibilityLiveRegion="polite"
        style={styles.slots}
      >
        {Array.from({ length }, (_unused, slotPosition) => {
          const digit = value[slotPosition];
          const isNext = slotPosition === value.length;
          return (
            <View
              key={slotPosition}
              style={[
                styles.slot,
                {
                  borderRadius: theme.radii.tile,
                  backgroundColor: guardDarkColors.background.card,
                  borderColor: isNext
                    ? guardDarkColors.brand.green
                    : guardDarkColors.border.subtle,
                  // The slots sit in two groups of three, as the code is read out.
                  marginRight: slotPosition === length / 2 - 1 ? KEY_GAP : 0,
                },
              ]}
            >
              <AppText
                style={{
                  fontFamily: theme.fonts.numeric.bold,
                  fontVariant: ["tabular-nums"],
                  fontSize: theme.fontSizes.heading,
                }}
              >
                {digit ?? ""}
              </AppText>
            </View>
          );
        })}
      </View>
      {KEYPAD_ROWS.map((keypadRow) => (
        <View key={keypadRow.join("")} style={styles.row}>
          {keypadRow.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={
                key === CLEAR_KEY
                  ? clearLabel
                  : key === DELETE_KEY
                    ? deleteLabel
                    : key
              }
              onPress={() => handleKey(key)}
              android_ripple={{ color: guardDarkColors.border.strong }}
              style={[
                styles.key,
                {
                  height: guardDarkSizes.keypadKey,
                  borderRadius: theme.radii.tile,
                  backgroundColor: guardDarkColors.background.card,
                },
              ]}
            >
              {key === DELETE_KEY ? (
                <GuardIcon
                  name="backspace"
                  size={24}
                  color={guardDarkColors.text.primary}
                />
              ) : key === CLEAR_KEY ? (
                <AppText variant="bodySmall" weight="semiBold" tone="secondary">
                  {clearLabel}
                </AppText>
              ) : (
                <AppText
                  style={{
                    fontFamily: theme.fonts.numeric.semiBold,
                    fontVariant: ["tabular-nums"],
                    fontSize: KEY_DIGIT_FONT_SIZE,
                  }}
                >
                  {key}
                </AppText>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  keypad: { gap: KEY_GAP },
  slots: { flexDirection: "row", gap: 8, marginBottom: 6 },
  slot: {
    flex: 1,
    height: SLOT_HEIGHT,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", gap: KEY_GAP },
  key: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
