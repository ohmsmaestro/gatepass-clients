/**
 * Dates and times are always shown in the estate's time zone,
 * `Africa/Lagos`, whatever the phone or browser is set to.
 */
export const ESTATE_TIME_ZONE = "Africa/Lagos";

const DISPLAY_LOCALE = "en-GB";

export type DateInput = string | number | Date;

interface LagosDateParts {
  year: number;
  monthName: string;
  day: number;
  weekdayName: string;
  hour24: number;
  minute: number;
}

const partsFormatter = new Intl.DateTimeFormat(DISPLAY_LOCALE, {
  timeZone: ESTATE_TIME_ZONE,
  year: "numeric",
  month: "short",
  day: "numeric",
  weekday: "short",
});

/**
 * Lagos has kept West Africa Time, one hour ahead of UTC with no daylight
 * saving, since 1919. The hour and minute are worked out from that offset
 * rather than read from `Intl`: the iOS JavaScript engine does not return
 * numeric hour and minute parts for an `h23` formatter, which showed every
 * time as `NaN:NaN` on iPhone.
 */
const LAGOS_OFFSET_MILLISECONDS = 60 * 60 * 1000;

function toDate(dateInput: DateInput): Date {
  return dateInput instanceof Date ? dateInput : new Date(dateInput);
}

function readLagosParts(dateInput: DateInput): LagosDateParts {
  const date = toDate(dateInput);
  const lagosClock = new Date(date.getTime() + LAGOS_OFFSET_MILLISECONDS);
  const partValues: Record<string, string> = {};
  for (const datePart of partsFormatter.formatToParts(date)) {
    partValues[datePart.type] = datePart.value;
  }
  return {
    year: Number(partValues.year),
    monthName: partValues.month ?? "",
    day: Number(partValues.day),
    weekdayName: partValues.weekday ?? "",
    hour24: lagosClock.getUTCHours(),
    minute: lagosClock.getUTCMinutes(),
  };
}

function formatTimeFromParts(dateParts: LagosDateParts): string {
  const period = dateParts.hour24 >= 12 ? "pm" : "am";
  const hour12 = dateParts.hour24 % 12 === 0 ? 12 : dateParts.hour24 % 12;
  return `${hour12}:${String(dateParts.minute).padStart(2, "0")} ${period}`;
}

/** `6 Jan 2027` */
export function formatDate(dateInput: DateInput): string {
  const dateParts = readLagosParts(dateInput);
  return `${dateParts.day} ${dateParts.monthName} ${dateParts.year}`;
}

/** `24 Dec` */
export function formatDayAndMonth(dateInput: DateInput): string {
  const dateParts = readLagosParts(dateInput);
  return `${dateParts.day} ${dateParts.monthName}`;
}

/**
 * `24 Dec` for a day of this year, `14 Jan 2027` for a day of any other:
 * a date without its year reads as this year's.
 */
export function formatDayAndMonthWithOtherYear(
  dateInput: DateInput,
  nowInput: DateInput = new Date(),
): string {
  const dateParts = readLagosParts(dateInput);
  const dayAndMonth = `${dateParts.day} ${dateParts.monthName}`;
  return dateParts.year === readLagosParts(nowInput).year
    ? dayAndMonth
    : `${dayAndMonth} ${dateParts.year}`;
}

/** `Sat 20 Dec` */
export function formatDayAndDate(dateInput: DateInput): string {
  const dateParts = readLagosParts(dateInput);
  return `${dateParts.weekdayName} ${dateParts.day} ${dateParts.monthName}`;
}

/** `2:14 pm` */
export function formatTime(dateInput: DateInput): string {
  return formatTimeFromParts(readLagosParts(dateInput));
}

/** `4 Jan 2026, 10:12 am` */
export function formatDateTime(dateInput: DateInput): string {
  const dateParts = readLagosParts(dateInput);
  return `${dateParts.day} ${dateParts.monthName} ${dateParts.year}, ${formatTimeFromParts(dateParts)}`;
}

/** `2:00 – 6:00 pm`, or `11:00 am – 2:00 pm` when the period differs. */
export function formatTimeRange(
  startInput: DateInput,
  endInput: DateInput,
): string {
  const startText = formatTime(startInput);
  const endText = formatTime(endInput);
  const startPeriod = startText.slice(-2);
  const endPeriod = endText.slice(-2);
  const startWithoutPeriod = startText.slice(0, -3);
  return startPeriod === endPeriod
    ? `${startWithoutPeriod} – ${endText}`
    : `${startText} – ${endText}`;
}

/** The calendar day in Lagos as `YYYY-MM-DD`, for comparing days. */
export function lagosDayKey(dateInput: DateInput): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ESTATE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(toDate(dateInput));
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** `Today`, `Yesterday`, a weekday within the last week, else `6 Jan 2027`. */
export function formatRelativeDay(
  dateInput: DateInput,
  nowInput: DateInput = new Date(),
): string {
  const dayKey = lagosDayKey(dateInput);
  const now = toDate(nowInput);
  if (dayKey === lagosDayKey(now)) {
    return "Today";
  }
  if (dayKey === lagosDayKey(now.getTime() - MILLISECONDS_PER_DAY)) {
    return "Yesterday";
  }
  const ageMilliseconds = now.getTime() - toDate(dateInput).getTime();
  if (ageMilliseconds > 0 && ageMilliseconds < 7 * MILLISECONDS_PER_DAY) {
    return readLagosParts(dateInput).weekdayName;
  }
  return formatDate(dateInput);
}

/** Countdown text: `48` → `0:48`, `1781` → `29:41`. */
export function formatCountdown(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Duration text: `168` minutes → `2 h 48 min`. */
export function formatDuration(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

export type PartOfDay = "Morning" | "Afternoon" | "Evening" | "Night";

/** Greeting bucket in Lagos time. */
export function partOfDay(dateInput: DateInput = new Date()): PartOfDay {
  const hour = readLagosParts(dateInput).hour24;
  if (hour >= 5 && hour < 12) {
    return "Morning";
  }
  if (hour >= 12 && hour < 17) {
    return "Afternoon";
  }
  if (hour >= 17 && hour < 21) {
    return "Evening";
  }
  return "Night";
}

/** `Wed 23 Dec, 11:59 pm` */
export function formatDayDateAndTime(dateInput: DateInput): string {
  const dateParts = readLagosParts(dateInput);
  return `${dateParts.weekdayName} ${dateParts.day} ${dateParts.monthName}, ${formatTimeFromParts(dateParts)}`;
}

/** `Today, 11:58 pm`; other days read `Fri 25 Dec, 11:58 pm`. */
export function formatRelativeDayAndTime(
  dateInput: DateInput,
  nowInput: DateInput = new Date(),
): string {
  if (lagosDayKey(dateInput) === lagosDayKey(nowInput)) {
    return `Today, ${formatTime(dateInput)}`;
  }
  return formatDayDateAndTime(dateInput);
}

const DATE_OF_BIRTH_DIGIT_COUNT = 8;
const EARLIEST_BIRTH_YEAR = 1900;

/**
 * Date of birth while it is typed as `DD / MM / YYYY`:
 * `14031968` → `14 / 03 / 1968`.
 */
export function formatDateOfBirthInput(enteredText: string): string {
  const digitsOnly = enteredText
    .replace(/\D/g, "")
    .slice(0, DATE_OF_BIRTH_DIGIT_COUNT);
  return [digitsOnly.slice(0, 2), digitsOnly.slice(2, 4), digitsOnly.slice(4)]
    .filter((digitGroup) => digitGroup.length > 0)
    .join(" / ");
}

/**
 * A typed `DD / MM / YYYY` as the contract's date, `1968-03-14`. Returns
 * `null` while it is incomplete or when it is not a real calendar day.
 */
export function parseDateOfBirth(enteredText: string): string | null {
  const digitsOnly = enteredText.replace(/\D/g, "");
  if (digitsOnly.length !== DATE_OF_BIRTH_DIGIT_COUNT) {
    return null;
  }
  const day = Number(digitsOnly.slice(0, 2));
  const month = Number(digitsOnly.slice(2, 4));
  const year = Number(digitsOnly.slice(4));
  if (year < EARLIEST_BIRTH_YEAR) {
    return null;
  }
  const calendarDay = new Date(Date.UTC(year, month - 1, day));
  const isRealDay =
    calendarDay.getUTCFullYear() === year &&
    calendarDay.getUTCMonth() === month - 1 &&
    calendarDay.getUTCDate() === day;
  if (!isRealDay) {
    return null;
  }
  return `${digitsOnly.slice(4)}-${digitsOnly.slice(2, 4)}-${digitsOnly.slice(0, 2)}`;
}

/**
 * Whole years between a `YYYY-MM-DD` birth date and today in Lagos, for the
 * "at least 18" rule of the identity check.
 */
export function ageInYears(
  dateOfBirth: string,
  nowInput: DateInput = new Date(),
): number {
  const [birthYear = 0, birthMonth = 0, birthDay = 0] = dateOfBirth
    .split("-")
    .map(Number);
  const [currentYear = 0, currentMonth = 0, currentDay = 0] = lagosDayKey(
    nowInput,
  )
    .split("-")
    .map(Number);
  const hasHadBirthdayThisYear =
    currentMonth > birthMonth ||
    (currentMonth === birthMonth && currentDay >= birthDay);
  return currentYear - birthYear - (hasHadBirthdayThisYear ? 0 : 1);
}

/** `Mar 2028` */
export function formatMonthAndYear(dateInput: DateInput): string {
  const dateParts = readLagosParts(dateInput);
  return `${dateParts.monthName} ${dateParts.year}`;
}

/** Today's calendar day in Lagos as `YYYY-MM-DD`. */
export function todayDayKey(nowInput: DateInput = new Date()): string {
  return lagosDayKey(nowInput);
}

interface CalendarDay {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

/** Reads a `YYYY-MM-DD` day key; `null` when it is not a real calendar day. */
export function parseDayKey(dayKey: string): CalendarDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (match === null) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const calendarDay = new Date(Date.UTC(year, month - 1, day));
  const isRealDay =
    calendarDay.getUTCFullYear() === year &&
    calendarDay.getUTCMonth() === month - 1 &&
    calendarDay.getUTCDate() === day;
  return isRealDay ? { year, month, day } : null;
}

/** Builds a `YYYY-MM-DD` day key; day and month overflow roll over as in a calendar. */
export function toDayKey(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

/** Number of days in a month (1 to 12) of a year. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** A day key moved by whole days: `addDaysToDayKey("2027-01-31", 1)` → `2027-02-01`. */
export function addDaysToDayKey(dayKey: string, dayCount: number): string {
  const calendarDay = parseDayKey(dayKey);
  if (calendarDay === null) {
    return dayKey;
  }
  return toDayKey(
    calendarDay.year,
    calendarDay.month,
    calendarDay.day + dayCount,
  );
}

/**
 * A day key moved by whole months, keeping the day of the month and
 * clamping to the month's last day: 31 Jan + 1 month → 28 Feb.
 */
export function addMonthsToDayKey(dayKey: string, monthCount: number): string {
  const calendarDay = parseDayKey(dayKey);
  if (calendarDay === null) {
    return dayKey;
  }
  const monthIndex = calendarDay.month - 1 + monthCount;
  const targetYear = calendarDay.year + Math.floor(monthIndex / 12);
  const targetMonth = (((monthIndex % 12) + 12) % 12) + 1;
  const targetDay = Math.min(
    calendarDay.day,
    daysInMonth(targetYear, targetMonth),
  );
  return toDayKey(targetYear, targetMonth, targetDay);
}

/** Months in one rent period. */
export const RENT_PERIOD_MONTHS = {
  YEARLY: 12,
  QUARTERLY: 3,
  MONTHLY: 1,
} as const;

/**
 * Last day of a rent period: start + one period − 1 day.
 * `periodEndDayKey("2027-02-01", "YEARLY")` → `2028-01-31`.
 */
export function periodEndDayKey(
  startDayKey: string,
  frequency: keyof typeof RENT_PERIOD_MONTHS,
): string {
  return addDaysToDayKey(
    addMonthsToDayKey(startDayKey, RENT_PERIOD_MONTHS[frequency]),
    -1,
  );
}

/** Whole days from one day key to another; negative when `toDayKeyValue` is earlier. */
export function daysBetweenDayKeys(
  fromDayKey: string,
  toDayKeyValue: string,
): number {
  const fromDay = parseDayKey(fromDayKey);
  const toDay = parseDayKey(toDayKeyValue);
  if (fromDay === null || toDay === null) {
    return 0;
  }
  return Math.round(
    (Date.UTC(toDay.year, toDay.month - 1, toDay.day) -
      Date.UTC(fromDay.year, fromDay.month - 1, fromDay.day)) /
      MILLISECONDS_PER_DAY,
  );
}

/** Greeting for the dashboard header: "Good morning", "Good afternoon", "Good evening". */
export function greetingForTimeOfDay(
  dateInput: DateInput = new Date(),
): string {
  const dayPart = partOfDay(dateInput);
  if (dayPart === "Morning") {
    return "Good morning";
  }
  return dayPart === "Afternoon" ? "Good afternoon" : "Good evening";
}

/**
 * Lagos keeps West Africa Time all year: one hour ahead of UTC, with no
 * daylight saving. Used only to turn an estate-local day and time into an
 * instant; everything shown goes through `Intl` with `ESTATE_TIME_ZONE`.
 */
const ESTATE_UTC_OFFSET_MINUTES = 60;
const MINUTES_PER_DAY = 24 * 60;
const MILLISECONDS_PER_MINUTE = 60_000;

/** Minutes since midnight in Lagos: `2:05 pm` → `845`. */
export function lagosMinutesOfDay(dateInput: DateInput): number {
  const dateParts = readLagosParts(dateInput);
  return dateParts.hour24 * 60 + dateParts.minute;
}

/**
 * The instant of a Lagos calendar day (`YYYY-MM-DD`) and a time of day in
 * minutes since midnight. Minutes past the end of the day roll into the
 * next day. Returns `null` when the day key is not a real calendar day.
 */
export function dateFromLagosDayAndMinutes(
  dayKey: string,
  minutesOfDay: number,
): Date | null {
  const calendarDay = parseDayKey(dayKey);
  if (calendarDay === null) {
    return null;
  }
  return new Date(
    Date.UTC(calendarDay.year, calendarDay.month - 1, calendarDay.day) +
      (minutesOfDay - ESTATE_UTC_OFFSET_MINUTES) * MILLISECONDS_PER_MINUTE,
  );
}

/** A time of day in minutes since midnight as `2:05 pm`. */
export function formatMinutesOfDay(minutesOfDay: number): string {
  const wrappedMinutes =
    ((Math.round(minutesOfDay) % MINUTES_PER_DAY) + MINUTES_PER_DAY) %
    MINUTES_PER_DAY;
  const hour24 = Math.floor(wrappedMinutes / 60);
  const minute = wrappedMinutes % 60;
  const period = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

/** The short weekday in Lagos: `Sat`. */
export function formatWeekday(dateInput: DateInput): string {
  return readLagosParts(dateInput).weekdayName;
}
