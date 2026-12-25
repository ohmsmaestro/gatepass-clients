import { formatMinutesOfDay } from "@gatepass/core";
import * as yup from "yup";
import type { ShiftRepeat } from "@/api/interfaces/roster";

const MINUTES_PER_DAY = 24 * 60;
const TIME_STEP_MINUTES = 30;

/** "Starts" and "Ends": every half hour of the day, as minutes since midnight. */
export const SHIFT_TIME_OPTIONS: { value: string; label: string }[] =
  Array.from(
    { length: MINUTES_PER_DAY / TIME_STEP_MINUTES },
    (_, stepNumber) => {
      const minutesOfDay = stepNumber * TIME_STEP_MINUTES;
      return {
        value: String(minutesOfDay),
        label: formatMinutesOfDay(minutesOfDay),
      };
    },
  );

export interface AssignShiftFormValues {
  guardId: string;
  /** Minutes since midnight, as the select holds them. */
  startMinutes: string;
  /** At or before the start means the next morning (a night shift). */
  endMinutes: string;
  repeat: ShiftRepeat;
  notifyNow: boolean;
}

const timeRule = (emptyMessage: string) =>
  yup.string().required(emptyMessage).matches(/^\d+$/, emptyMessage);

/**
 * 179 · Shift roster — assign shift (estate PRD 6.7): a guard, the hours
 * and how the shift repeats. Whether the guard may work those hours is
 * the platform's to say.
 */
export const assignShiftSchema = yup.object({
  guardId: yup.string().required("Choose a guard"),
  startMinutes: timeRule("Choose when the shift starts"),
  endMinutes: timeRule("Choose when the shift ends").test(
    "differs-from-start",
    "The shift must end after it starts",
    function isAfterStart(endMinutes) {
      return endMinutes !== (this.parent as AssignShiftFormValues).startMinutes;
    },
  ),
  repeat: yup
    .string()
    .oneOf(["NONE", "DAILY_THIS_WEEK", "WEEKLY"])
    .required("Choose how the shift repeats"),
  notifyNow: yup.boolean().required(),
});
