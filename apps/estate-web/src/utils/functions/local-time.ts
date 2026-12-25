/**
 * The contract's `LocalTime` ("06:00", sometimes with seconds) as the
 * console shows and edits it: 12-hour labels and 30-minute steps.
 */

const MINUTES_PER_STEP = 30;
const STEPS_PER_DAY = (24 * 60) / MINUTES_PER_STEP;

/** "06:00" → "6 am", "18:30" → "6:30 pm" */
export function clockLabel(localTime: string): string {
  const [hourText = "0", minuteText = "00"] = localTime.split(":");
  const hour = Number(hourText);
  const hourOnClock = hour % 12 === 0 ? 12 : hour % 12;
  const minutes = minuteText === "00" ? "" : `:${minuteText}`;
  return `${hourOnClock}${minutes} ${hour < 12 ? "am" : "pm"}`;
}

/** The day in 30-minute steps: "00:00", "00:30" … "23:30". */
export const TIME_OPTIONS = Array.from(
  { length: STEPS_PER_DAY },
  (_, stepNumber) => {
    const totalMinutes = stepNumber * MINUTES_PER_STEP;
    const hourText = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
    const minuteText = String(totalMinutes % 60).padStart(2, "0");
    const localTime = `${hourText}:${minuteText}`;
    return { value: localTime, label: clockLabel(localTime) };
  },
);

/** Drops the seconds: the selects work in HH:mm. */
export function toHoursAndMinutes(
  localTime: string | null | undefined,
  fallback: string,
): string {
  return localTime ? localTime.slice(0, 5) : fallback;
}
