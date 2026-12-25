import {
  dateFromLagosDayAndMinutes,
  lagosDayKey,
  parseDayKey,
  toDayKey,
} from "@gatepass/core";
import { copy } from "../../../copy/en";
import type { CreatePassRequest, UpdatePassRequest } from "./passForm";
import type { Pass } from "./passView";

/** The schedule a staff pass (24) is edited as. Days are 1 (Monday) to 7 (Sunday). */
export interface StaffScheduleValues {
  daysOfWeek: number[];
  /** Minutes since midnight in Lagos. */
  arriveFromMinutes: number;
  leaveByMinutes: number;
  arrivalAlerts: boolean;
}

export const STAFF_ROLE_KEYS = [
  "CLEANER",
  "DRIVER",
  "NANNY",
  "COOK",
  "OTHER",
] as const;

export type StaffRoleKey = (typeof STAFF_ROLE_KEYS)[number];

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;

/** The design's sample: Tuesday and Friday, 8:00 am to 2:00 pm, alerts on. */
export const DEFAULT_STAFF_SCHEDULE: StaffScheduleValues = {
  daysOfWeek: [2, 5],
  arriveFromMinutes: 8 * MINUTES_PER_HOUR,
  leaveByMinutes: 14 * MINUTES_PER_HOUR,
  arrivalAlerts: true,
};

/** Contract `LocalTime` (`08:00`) → minutes since midnight; `null` when unreadable. */
export function parseLocalTime(localTime: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(localTime);
  if (match === null) {
    return null;
  }
  const minutesOfDay = Number(match[1]) * MINUTES_PER_HOUR + Number(match[2]);
  return minutesOfDay >= 0 && minutesOfDay < MINUTES_PER_DAY
    ? minutesOfDay
    : null;
}

/** Minutes since midnight → contract `LocalTime` (`08:00`). */
export function toLocalTime(minutesOfDay: number): string {
  const hour = Math.floor(minutesOfDay / MINUTES_PER_HOUR);
  const minute = minutesOfDay % MINUTES_PER_HOUR;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** The schedule of an existing staff pass, as the screen edits it. */
export function scheduleValuesFromPass(pass: Pass): StaffScheduleValues {
  const schedule = pass.schedule;
  if (schedule === undefined) {
    return DEFAULT_STAFF_SCHEDULE;
  }
  return {
    daysOfWeek: sortedDays(schedule.daysOfWeek),
    arriveFromMinutes:
      parseLocalTime(schedule.arriveFrom) ??
      DEFAULT_STAFF_SCHEDULE.arriveFromMinutes,
    leaveByMinutes:
      parseLocalTime(schedule.leaveBy) ?? DEFAULT_STAFF_SCHEDULE.leaveByMinutes,
    arrivalAlerts: schedule.arrivalAlerts,
  };
}

function sortedDays(daysOfWeek: readonly number[]): number[] {
  return [...new Set(daysOfWeek)]
    .filter((dayOfWeek) => dayOfWeek >= 1 && dayOfWeek <= DAYS_PER_WEEK)
    .sort((firstDay, secondDay) => firstDay - secondDay);
}

/** The days with one day switched on or off. */
export function toggleDay(
  daysOfWeek: readonly number[],
  dayOfWeek: number,
): number[] {
  return daysOfWeek.includes(dayOfWeek)
    ? daysOfWeek.filter((selectedDay) => selectedDay !== dayOfWeek)
    : sortedDays([...daysOfWeek, dayOfWeek]);
}

/** Why a schedule cannot be saved, in words, or `undefined` when it can. */
export function scheduleProblem(
  values: StaffScheduleValues,
): { field: "days" | "hours"; message: string } | undefined {
  if (values.daysOfWeek.length === 0) {
    return {
      field: "days",
      message: copy.staffAndEventPasses.staff.pickOneDay,
    };
  }
  if (values.leaveByMinutes <= values.arriveFromMinutes) {
    return {
      field: "hours",
      message: copy.staffAndEventPasses.staff.leaveAfterArrive,
    };
  }
  return undefined;
}

/** `PATCH /tenant/passes/{id}` body: only the schedule fields that differ from the pass. */
export function scheduleChanges(
  values: StaffScheduleValues,
  pass: Pass,
): UpdatePassRequest {
  const savedValues = scheduleValuesFromPass(pass);
  const schedule: NonNullable<UpdatePassRequest["schedule"]> = {};
  if (savedValues.daysOfWeek.join(",") !== values.daysOfWeek.join(",")) {
    schedule.daysOfWeek = values.daysOfWeek;
  }
  if (savedValues.arriveFromMinutes !== values.arriveFromMinutes) {
    schedule.arriveFrom = toLocalTime(values.arriveFromMinutes);
  }
  if (savedValues.leaveByMinutes !== values.leaveByMinutes) {
    schedule.leaveBy = toLocalTime(values.leaveByMinutes);
  }
  if (savedValues.arrivalAlerts !== values.arrivalAlerts) {
    schedule.arrivalAlerts = values.arrivalAlerts;
  }
  return Object.keys(schedule).length > 0 ? { schedule } : {};
}

/**
 * When a new staff pass ends: the last minute of the rent period in force
 * (the pass ends with the tenancy), or a year from now when the period is
 * not known (a household member does not see rent).
 */
export function staffPassEnd(
  now: Date,
  tenancyPeriodEndsOn: string | undefined,
): Date {
  const periodEnd =
    tenancyPeriodEndsOn === undefined
      ? null
      : dateFromLagosDayAndMinutes(tenancyPeriodEndsOn, MINUTES_PER_DAY - 1);
  if (periodEnd !== null && periodEnd.getTime() > now.getTime()) {
    return periodEnd;
  }
  const today = parseDayKey(lagosDayKey(now));
  const yearFromNow =
    today === null
      ? null
      : dateFromLagosDayAndMinutes(
          toDayKey(today.year + 1, today.month, today.day),
          MINUTES_PER_DAY - 1,
        );
  return yearFromNow ?? new Date(now.getTime() + 365 * 24 * 60 * 60_000);
}

/** `POST /tenant/passes` body of a new staff pass (`type: STAFF`, `schedule`). */
export function createStaffPassRequest(input: {
  name: string;
  roleLabel: string;
  noteForGate: string;
  values: StaffScheduleValues;
  now: Date;
  validUntil: Date;
  /** An uploaded `STAFF_PHOTO`, when one was added. */
  photoFileId?: string | null;
}): CreatePassRequest {
  const trimmedNote = input.noteForGate.trim();
  return {
    type: "STAFF",
    guestName: input.name.trim(),
    partySize: 1,
    validFrom: input.now.toISOString(),
    validUntil: input.validUntil.toISOString(),
    ...(trimmedNote ? { noteForGate: trimmedNote } : {}),
    schedule: {
      roleLabel: input.roleLabel,
      daysOfWeek: input.values.daysOfWeek,
      arriveFrom: toLocalTime(input.values.arriveFromMinutes),
      leaveBy: toLocalTime(input.values.leaveByMinutes),
      arrivalAlerts: input.values.arrivalAlerts,
      ...(input.photoFileId ? { photoFileId: input.photoFileId } : {}),
    },
  };
}

/**
 * How many scheduled days the month has had up to and including today in
 * Lagos, the "8" of "7 of 8 days". Days before the pass was made are not
 * counted.
 */
export function scheduledDaysThisMonth(
  daysOfWeek: readonly number[],
  now: Date,
  passCreatedAt: string,
): number {
  const today = parseDayKey(lagosDayKey(now));
  if (today === null) {
    return 0;
  }
  const createdDayKey = lagosDayKey(passCreatedAt);
  let scheduledDayCount = 0;
  for (let day = 1; day <= today.day; day += 1) {
    if (toDayKey(today.year, today.month, day) < createdDayKey) {
      continue;
    }
    // `getUTCDay` counts from Sunday = 0; the contract from Monday = 1.
    const weekday = new Date(
      Date.UTC(today.year, today.month - 1, day),
    ).getUTCDay();
    const dayOfWeek = weekday === 0 ? DAYS_PER_WEEK : weekday;
    if (daysOfWeek.includes(dayOfWeek)) {
      scheduledDayCount += 1;
    }
  }
  return scheduledDayCount;
}

/** Whether a month (`YYYY-MM`) is the current one in Lagos. */
export function isCurrentMonth(month: string, now: Date): boolean {
  const today = parseDayKey(lagosDayKey(now));
  if (today === null) {
    return false;
  }
  const [yearText, monthText] = month.split("-");
  return (
    Number(yearText) === today.year &&
    Number(monthText) >= 1 &&
    Number(monthText) <= MONTHS_PER_YEAR &&
    Number(monthText) === today.month
  );
}
