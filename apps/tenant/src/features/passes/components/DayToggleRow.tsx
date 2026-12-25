import { AppText, useTheme } from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

interface DayToggleRowProps {
  /** Names the group for screen readers: "Days". */
  accessibilityLabel: string;
  /** Selected days, 1 (Monday) to 7 (Sunday). */
  daysOfWeek: readonly number[];
  onToggleDay: (dayOfWeek: number) => void;
  isDisabled?: boolean;
}

/**
 * The seven day buttons "M T W T F S S" of 24: selected days are dark,
 * each button is read by its full day name.
 */
export function DayToggleRow({
  accessibilityLabel,
  daysOfWeek,
  onToggleDay,
  isDisabled = false,
}: DayToggleRowProps) {
  const theme = useTheme();
  const staffCopy = copy.staffAndEventPasses.staff;
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.row}>
      {staffCopy.dayLetters.map((dayLetter, position) => {
        const dayOfWeek = position + 1;
        const isSelected = daysOfWeek.includes(dayOfWeek);
        return (
          <Pressable
            key={staffCopy.dayNames[position]}
            accessibilityRole="checkbox"
            accessibilityLabel={staffCopy.dayNames[position]}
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
                transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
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
  day: { flex: 1, alignItems: "center", justifyContent: "center", borderWidth: 1 },
});
