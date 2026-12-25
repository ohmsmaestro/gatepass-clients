import { AppText, WheelPicker } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { TIME_STEP_MINUTES } from "../model/passWindow";

const HOURS_PER_HALF_DAY = 12;
const MINUTES_PER_HOUR = 60;

const HOUR_OPTIONS = Array.from(
  { length: HOURS_PER_HALF_DAY },
  (_unused, position) => {
    const hour = position + 1;
    return { value: hour, label: String(hour) };
  },
);
const MINUTE_OPTIONS = Array.from(
  { length: MINUTES_PER_HOUR / TIME_STEP_MINUTES },
  (_unused, position) => {
    const minute = position * TIME_STEP_MINUTES;
    return { value: minute, label: String(minute).padStart(2, "0") };
  },
);
const PERIOD_OPTIONS = [
  { value: "am" as const, label: copy.passes.whenSheet.am },
  { value: "pm" as const, label: copy.passes.whenSheet.pm },
];

/** Minutes since midnight as the three wheel values. */
function wheelValues(minutesOfDay: number): {
  hour: number;
  minute: number;
  period: "am" | "pm";
} {
  const hour24 = Math.floor(minutesOfDay / MINUTES_PER_HOUR) % 24;
  // A time between steps (an extended or edited pass) snaps to the step below.
  const minute =
    Math.floor((minutesOfDay % MINUTES_PER_HOUR) / TIME_STEP_MINUTES) *
    TIME_STEP_MINUTES;
  return {
    hour:
      hour24 % HOURS_PER_HALF_DAY === 0
        ? HOURS_PER_HALF_DAY
        : hour24 % HOURS_PER_HALF_DAY,
    minute,
    period: hour24 >= HOURS_PER_HALF_DAY ? "pm" : "am",
  };
}

function minutesOfDayFrom(
  hour: number,
  minute: number,
  period: "am" | "pm",
): number {
  const hour24 =
    (hour % HOURS_PER_HALF_DAY) + (period === "pm" ? HOURS_PER_HALF_DAY : 0);
  return hour24 * MINUTES_PER_HOUR + minute;
}

interface TimeWheelsProps {
  label: string;
  minutesOfDay: number;
  onChangeMinutes: (minutesOfDay: number) => void;
  isDisabled?: boolean;
}

/** Hour, minute (5-minute steps) and am / pm wheels of one time. */
export function TimeWheels({
  label,
  minutesOfDay,
  onChangeMinutes,
  isDisabled = false,
}: TimeWheelsProps) {
  const { hour, minute, period } = wheelValues(minutesOfDay);
  return (
    <View style={styles.time}>
      <AppText variant="label" tone="label" align="center">
        {label}
      </AppText>
      <View style={styles.timeWheels}>
        <View style={styles.wheel}>
          <WheelPicker
            accessibilityLabel={copy.passes.whenSheet.hourLabel(label)}
            options={HOUR_OPTIONS}
            value={hour}
            onChangeValue={(newHour) =>
              onChangeMinutes(minutesOfDayFrom(newHour, minute, period))
            }
            isDisabled={isDisabled}
          />
        </View>
        <View style={styles.wheel}>
          <WheelPicker
            accessibilityLabel={copy.passes.whenSheet.minuteLabel(label)}
            options={MINUTE_OPTIONS}
            value={minute}
            onChangeValue={(newMinute) =>
              onChangeMinutes(minutesOfDayFrom(hour, newMinute, period))
            }
            isDisabled={isDisabled}
          />
        </View>
        <View style={styles.wheel}>
          <WheelPicker
            accessibilityLabel={copy.passes.whenSheet.periodLabel(label)}
            options={PERIOD_OPTIONS}
            value={period}
            onChangeValue={(newPeriod) =>
              onChangeMinutes(minutesOfDayFrom(hour, minute, newPeriod))
            }
            isDisabled={isDisabled}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  time: { flex: 1, gap: 6 },
  timeWheels: { flexDirection: "row", gap: 4 },
  wheel: { flex: 1 },
});
