import { AppText, BottomSheet, Button } from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { TimeWheels } from "./TimeWheels";

interface TimePickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  /** One time ("Arrives from") or two side by side ("From", "Until"). */
  times: readonly { label: string; minutesOfDay: number }[];
  /** The line under the wheels for the times as they stand, e.g. "Ends Sun 21 Dec". */
  noteFor?: (minutesOfDay: readonly number[]) => string | undefined;
  setLabel: string;
  /** The chosen times, in the order of `times`. */
  onSet: (minutesOfDay: number[]) => void;
}

/**
 * A bottom sheet with the hour, minute and am / pm wheels of the "When"
 * sheet, for the hours of a staff pass (24) and the time of an event (25).
 */
export function TimePickerSheet({ isOpen, ...editorProps }: TimePickerSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={editorProps.onClose}
      title={editorProps.title}
    >
      {/* Mounted per opening, so the wheels start from the current times. */}
      {isOpen ? <TimeEditor {...editorProps} /> : null}
    </BottomSheet>
  );
}

function TimeEditor({
  onClose,
  times,
  noteFor,
  setLabel,
  onSet,
}: Omit<TimePickerSheetProps, "isOpen">) {
  const [chosenMinutes, setChosenMinutes] = useState(() =>
    times.map((time) => time.minutesOfDay),
  );
  const note = noteFor?.(chosenMinutes);
  return (
    <View style={styles.content}>
      <View style={styles.wheels}>
        {times.map((time, position) => (
          <TimeWheels
            key={time.label}
            label={time.label}
            minutesOfDay={chosenMinutes[position] ?? time.minutesOfDay}
            onChangeMinutes={(minutesOfDay) =>
              setChosenMinutes((currentMinutes) =>
                currentMinutes.map((currentValue, currentPosition) =>
                  currentPosition === position ? minutesOfDay : currentValue,
                ),
              )
            }
          />
        ))}
      </View>
      {note ? (
        <AppText variant="meta" tone="secondary" align="center">
          {note}
        </AppText>
      ) : null}
      <Button
        label={setLabel}
        onPress={() => {
          onSet(chosenMinutes);
          onClose();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 8 },
  wheels: { flexDirection: "row", gap: 16 },
});
