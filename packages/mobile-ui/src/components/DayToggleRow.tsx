import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useReduceMotion } from "../accessibility";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface DayToggleRowProps {
  /** Names the group for screen readers: "Days". */
  accessibilityLabel: string;
  /** The seven letters drawn on the buttons, Monday first: "M", "T", … */
  dayLetters: readonly string[];
  /** The seven full names read by screen readers, Monday first. */
  dayNames: readonly string[];
  /** Selected days, 1 (Monday) to 7 (Sunday). */
  daysOfWeek: readonly number[];
  onToggleDay: (dayOfWeek: number) => void;
  isDisabled?: boolean;
}

/**
 * Seven day buttons "M T W T F S S" (tenant 24): any number can be
 * selected, selected days are dark, each button is read by its full name.
 */
export function DayToggleRow({
  accessibilityLabel,
  dayLetters,
  dayNames,
  daysOfWeek,
  onToggleDay,
  isDisabled = false,
}: DayToggleRowProps) {
  const theme = useTheme();
  const isReduceMotionEnabled = useReduceMotion();
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.row}>
      {dayLetters.map((dayLetter, position) => {
        const dayOfWeek = position + 1;
        const isSelected = daysOfWeek.includes(dayOfWeek);
        return (
          <Pressable
            key={dayNames[position] ?? dayOfWeek}
            accessibilityRole="checkbox"
            accessibilityLabel={dayNames[position]}
            accessibilityState={{ checked: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onToggleDay(dayOfWeek)}
            style={({ pressed }) => [
              styles.day,
              {
                minHeight: theme.sizes.touchTarget,
                borderRadius: theme.radii.tile,
                borderColor: isSelected
                  ? theme.colors.textPrimary
                  : theme.colors.border,
                backgroundColor: isSelected
                  ? theme.colors.textPrimary
                  : theme.colors.surface,
                opacity: isDisabled ? 0.5 : 1,
                transform: [
                  {
                    scale:
                      pressed && !isReduceMotionEnabled
                        ? theme.motion.pressScale
                        : 1,
                  },
                ],
              },
            ]}
          >
            <AppText
              variant="body"
              weight="semiBold"
              style={{
                color: isSelected
                  ? theme.colors.surface
                  : theme.colors.textPrimary,
              }}
            >
              {dayLetter}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6 },
  day: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
});
