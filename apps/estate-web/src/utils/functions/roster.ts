import {
  addDaysToDayKey,
  firstNameOf,
  formatDate,
  formatDayAndMonth,
  formatTime,
  lagosDayKey,
  parseDayKey,
  todayDayKey,
} from "@gatepass/core";
import type {
  Roster,
  RosterCandidate,
  RosterChange,
  RosterCopySkippedShift,
  RosterHours,
  RosterSlot,
  RosterTone,
  ShiftRepeat,
  ShiftState,
} from "@/api/interfaces/roster";

export const DAYS_PER_WEEK = 7;
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Noon in estate time, so a day key formats as its own day anywhere. */
export function noonOf(dayKey: string): string {
  return `${dayKey}T12:00:00+01:00`;
}

/** Monday of the week a day falls in, as a day key. */
export function mondayOf(dayKey: string): string {
  const weekday = new Date(noonOf(dayKey)).getUTCDay();
  return addDaysToDayKey(dayKey, weekday === 0 ? -6 : 1 - weekday);
}

/**
 * The week named by `?week=`: its Monday. Anything that is not a real day
 * reads as the current week, and a day inside a week reads as that week.
 */
export function weekStartOf(weekParameter: string): string {
  const isRealDay =
    DAY_KEY_PATTERN.test(weekParameter) && parseDayKey(weekParameter) !== null;
  return mondayOf(isRealDay ? weekParameter : todayDayKey());
}

/** Monday to Sunday of a week, as day keys. */
export function weekDaysOf(weekStart: string): string[] {
  return Array.from({ length: DAYS_PER_WEEK }, (_, dayNumber) =>
    addDaysToDayKey(weekStart, dayNumber),
  );
}

/** "21 – 27 Dec 2026"; "28 Dec – 3 Jan 2027" across a month. */
export function weekRangeLabel(weekStart: string): string {
  const weekEnd = addDaysToDayKey(weekStart, DAYS_PER_WEEK - 1);
  const firstDay = parseDayKey(weekStart);
  const lastDay = parseDayKey(weekEnd);
  const isOneMonth =
    firstDay !== null && lastDay !== null && firstDay.month === lastDay.month;
  const startText = isOneMonth
    ? String(firstDay.day)
    : formatDayAndMonth(noonOf(weekStart));
  return `${startText} – ${formatDate(noonOf(weekEnd))}`;
}

/** "14 – 20 Dec": the week without its year, for the copy confirmation. */
export function shortWeekRangeLabel(weekStart: string): string {
  const weekEnd = addDaysToDayKey(weekStart, DAYS_PER_WEEK - 1);
  const firstDay = parseDayKey(weekStart);
  const lastDay = parseDayKey(weekEnd);
  const isOneMonth =
    firstDay !== null && lastDay !== null && firstDay.month === lastDay.month;
  const startText = isOneMonth
    ? String(firstDay.day)
    : formatDayAndMonth(noonOf(weekStart));
  return `${startText} – ${formatDayAndMonth(noonOf(weekEnd))}`;
}

/** "7:00 am" → "7 am"; "4:30 pm" stays. */
export function shortClock(timestamp: string | Date): string {
  return formatTime(timestamp).replace(":00", "");
}

/** "7 am – 7 pm", or "4 – 10 pm" when both ends share the period. */
export function shiftHoursText(
  startsAt: string | Date,
  endsAt: string | Date,
): string {
  const startText = shortClock(startsAt);
  const endText = shortClock(endsAt);
  const startPeriod = startText.slice(-2);
  return startPeriod === endText.slice(-2)
    ? `${startText.slice(0, -3)} – ${endText}`
    : `${startText} – ${endText}`;
}

/** "the walk gate", "Gate 1": a gate's name inside a sentence. */
export function gatePhrase(gateName: string): string {
  return /^gate\b/i.test(gateName)
    ? gateName
    : `the ${gateName.charAt(0).toLowerCase()}${gateName.slice(1)}`;
}

/** "the walk gate phone", "the Gate 1 phone". */
export function gatePhonePhrase(gateName: string): string {
  const nameInSentence = /^gate\b/i.test(gateName)
    ? gateName
    : `${gateName.charAt(0).toLowerCase()}${gateName.slice(1)}`;
  return `the ${nameInSentence} phone`;
}

/* ------------------------------------------------------------------ */
/* Grid                                                                */
/* ------------------------------------------------------------------ */

export type RosterSlotKind = "CLOSED" | "EMPTY" | "FILLED";

export function slotKindOf(rosterSlot: RosterSlot): RosterSlotKind {
  if (rosterSlot.gateClosed || rosterSlot.shiftId === null) {
    return "CLOSED";
  }
  return rosterSlot.guard ? "FILLED" : "EMPTY";
}

/** A row of the grid: one shift pattern of one gate, Monday to Sunday. */
export interface RosterRow {
  key: string;
  gateId: string;
  gateName: string;
  /** Shift pattern name: "Day", "Night", "Evening". */
  template: string;
  /** "7 am – 7 pm"; empty when the platform sends no hours. */
  hoursText: string;
  /** One entry per day of the week; `null` where the platform sent none. */
  slots: (RosterSlot | null)[];
}

/**
 * The grid's rows from the platform's per-gate slots: a row per shift
 * pattern of a gate, in the order the patterns first appear, each with a
 * cell per day of the week.
 */
export function rosterRowsOf(
  roster: Roster,
  weekStart: string,
  shownGateId: string,
): RosterRow[] {
  const weekDays = weekDaysOf(weekStart);
  const rosterRows: RosterRow[] = [];
  for (const gateRows of roster.gates) {
    if (shownGateId !== "" && gateRows.gate.id !== shownGateId) {
      continue;
    }
    const templateNames: string[] = [];
    for (const rosterSlot of gateRows.slots) {
      if (!templateNames.includes(rosterSlot.template)) {
        templateNames.push(rosterSlot.template);
      }
    }
    for (const templateName of templateNames) {
      const templateSlots = gateRows.slots.filter(
        (rosterSlot) => rosterSlot.template === templateName,
      );
      const timedSlot = templateSlots.find(
        (rosterSlot) => rosterSlot.startsAt && rosterSlot.endsAt,
      );
      rosterRows.push({
        key: `${gateRows.gate.id}-${templateName}`,
        gateId: gateRows.gate.id,
        gateName: gateRows.gate.name,
        template: templateName,
        hoursText:
          timedSlot?.startsAt && timedSlot.endsAt
            ? shiftHoursText(timedSlot.startsAt, timedSlot.endsAt)
            : "",
        slots: weekDays.map(
          (weekDay) =>
            templateSlots.find((rosterSlot) => rosterSlot.date === weekDay) ??
            null,
        ),
      });
    }
  }
  return rosterRows;
}

/** A slot with the gate it belongs to, as the assign drawer needs it. */
export interface LocatedSlot {
  slot: RosterSlot;
  gateId: string;
  gateName: string;
}

export function findRosterSlot(
  roster: Roster | undefined,
  shiftId: string | null,
): LocatedSlot | null {
  if (!roster || !shiftId) {
    return null;
  }
  for (const gateRows of roster.gates) {
    const rosterSlot = gateRows.slots.find(
      (candidateSlot) => candidateSlot.shiftId === shiftId,
    );
    if (rosterSlot) {
      return {
        slot: rosterSlot,
        gateId: gateRows.gate.id,
        gateName: gateRows.gate.name,
      };
    }
  }
  return null;
}

/** Shifts that have not started being worked: still the estate's to change. */
const CHANGEABLE_STATES: readonly ShiftState[] = ["DRAFT", "PUBLISHED"];

/**
 * A filled tile opens "Change shift" only while the shift is planned and
 * has not ended; signed-in, worked, missed and past shifts are read-only.
 */
export function isSlotChangeable(
  rosterSlot: RosterSlot,
  now: Date = new Date(),
): boolean {
  if (slotKindOf(rosterSlot) !== "FILLED" || rosterSlot.state === null) {
    return false;
  }
  if (!CHANGEABLE_STATES.includes(rosterSlot.state)) {
    return false;
  }
  return rosterSlot.endsAt
    ? new Date(rosterSlot.endsAt).getTime() > now.getTime()
    : rosterSlot.date >= lagosDayKey(now);
}

/** An empty slot can be filled until its day is over. */
export function isSlotAssignable(
  rosterSlot: RosterSlot,
  now: Date = new Date(),
): boolean {
  return (
    slotKindOf(rosterSlot) === "EMPTY" && rosterSlot.date >= lagosDayKey(now)
  );
}

/**
 * The second line of a tile. The artboard draws "Planned" and "Signed
 * in"; "Missed" is in the PRD; "Worked" and "Cancelled" are the words the
 * guard page uses for the same states.
 */
const SLOT_STATE_LABELS: Record<ShiftState, string> = {
  DRAFT: "Planned",
  PUBLISHED: "Planned",
  SIGNED_IN: "Signed in",
  COMPLETED: "Worked",
  MISSED: "Missed",
  CANCELLED: "Cancelled",
};

export function slotStateLabel(state: ShiftState | null): string {
  return state ? SLOT_STATE_LABELS[state] : "Planned";
}

/** Tile fill and text per guard colour family. */
const TONE_TILE_CLASSES: Record<RosterTone, string> = {
  GREEN: "bg-success-bg text-success-fg",
  AMBER: "bg-warning-bg text-warning-fg",
  RED: "bg-danger-bg text-danger-fg",
  NAVY: "bg-line text-content",
  BLUE: "bg-info-bg text-info-fg",
  PURPLE: "bg-purple-bg text-purple-fg",
  GREY: "bg-neutral-bg text-neutral-fg",
};

export function toneTileClasses(tone: RosterTone): string {
  return TONE_TILE_CLASSES[tone];
}

/** Whether no slot of the week has a guard: "No shifts yet for this week." */
export function isRosterUnassigned(roster: Roster): boolean {
  return roster.gates.every((gateRows) =>
    gateRows.slots.every((rosterSlot) => !rosterSlot.guard),
  );
}

/**
 * The template name the platform gives a sign-in nobody was rostered for.
 * Such a row is a record of what happened, not part of the plan, so it is
 * never copied into another week.
 */
const UNROSTERED_TEMPLATE = "Unrostered";

/**
 * Rostered slots of a week that have a guard: the "38 shifts" of the copy
 * confirmation.
 */
export function assignedShiftCount(roster: Roster): number {
  return roster.gates.reduce(
    (shiftCount, gateRows) =>
      shiftCount +
      gateRows.slots.filter(
        (rosterSlot) =>
          rosterSlot.guard &&
          rosterSlot.state !== "CANCELLED" &&
          rosterSlot.template !== UNROSTERED_TEMPLATE,
      ).length,
    0,
  );
}

/* ------------------------------------------------------------------ */
/* Month calendar                                                      */
/* ------------------------------------------------------------------ */

const DAYS_TO_THURSDAY = 3;
const MID_MONTH_DAY = "15";

/**
 * The month a week belongs to, `YYYY-MM`: the month of its Thursday, so
 * a week that straddles two months opens the one most of it is in.
 */
export function monthOfWeek(weekStart: string): string {
  return addDaysToDayKey(weekStart, DAYS_TO_THURSDAY).slice(0, 7);
}

/** A day in the middle of a month: its week always belongs to that month. */
export function midMonthDayOf(month: string): string {
  return `${month}-${MID_MONTH_DAY}`;
}

/**
 * The month as calendar rows, Monday first: day keys, with `null` in the
 * cells before the 1st and after the last day.
 */
export function monthCalendarRows(month: string): (string | null)[][] {
  const firstDay = `${month}-01`;
  const calendarCells: (string | null)[] = [];
  for (
    let dayKey = mondayOf(firstDay);
    dayKey.slice(0, 7) <= month;
    dayKey = addDaysToDayKey(dayKey, 1)
  ) {
    calendarCells.push(dayKey.startsWith(month) ? dayKey : null);
  }
  while (calendarCells.length % DAYS_PER_WEEK !== 0) {
    calendarCells.push(null);
  }
  const calendarRows: (string | null)[][] = [];
  for (
    let cellNumber = 0;
    cellNumber < calendarCells.length;
    cellNumber += DAYS_PER_WEEK
  ) {
    calendarRows.push(
      calendarCells.slice(cellNumber, cellNumber + DAYS_PER_WEEK),
    );
  }
  return calendarRows;
}

/** Shifts a day needs and how many of them have a guard. */
export interface DayCoverage {
  shiftCount: number;
  coveredCount: number;
}

/**
 * Coverage per day of a roster, for the gates shown. A closed gate needs
 * nobody, and an unrostered sign-in is not a shift of the plan.
 */
export function coverageByDay(
  roster: Roster,
  gateId: string,
): Map<string, DayCoverage> {
  const coverage = new Map<string, DayCoverage>();
  for (const gateRows of roster.gates) {
    if (gateId !== "" && gateRows.gate.id !== gateId) {
      continue;
    }
    for (const rosterSlot of gateRows.slots) {
      if (
        rosterSlot.gateClosed ||
        rosterSlot.template === UNROSTERED_TEMPLATE
      ) {
        continue;
      }
      const dayCoverage = coverage.get(rosterSlot.date) ?? {
        shiftCount: 0,
        coveredCount: 0,
      };
      dayCoverage.shiftCount += 1;
      if (rosterSlot.guard && rosterSlot.state !== "CANCELLED") {
        dayCoverage.coveredCount += 1;
      }
      coverage.set(rosterSlot.date, dayCoverage);
    }
  }
  return coverage;
}

/** "6 of 6 covered", "1 gap", or "No shifts" for a day nothing is planned on. */
export function dayCoverageText(dayCoverage: DayCoverage | undefined): string {
  if (!dayCoverage || dayCoverage.shiftCount === 0) {
    return "No shifts";
  }
  const gapCount = dayCoverage.shiftCount - dayCoverage.coveredCount;
  return gapCount === 0
    ? `${dayCoverage.coveredCount} of ${dayCoverage.shiftCount} covered`
    : `${gapCount} ${gapCount === 1 ? "gap" : "gaps"}`;
}

/* ------------------------------------------------------------------ */
/* Sentences                                                           */
/* ------------------------------------------------------------------ */

/** "Walk gate · Thursday 24 Dec · 4 – 10 pm": the drawer's subtitle. */
const LONG_WEEKDAY_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Lagos",
  weekday: "long",
});

export function slotSummary(locatedSlot: LocatedSlot): string {
  const { slot, gateName } = locatedSlot;
  const dayNoon = noonOf(slot.date);
  const summaryParts = [
    gateName,
    `${LONG_WEEKDAY_FORMAT.format(new Date(dayNoon))} ${formatDayAndMonth(dayNoon)}`,
  ];
  if (slot.startsAt && slot.endsAt) {
    summaryParts.push(shiftHoursText(slot.startsAt, slot.endsAt));
  }
  return summaryParts.join(" · ");
}

/** "84 h · over 72": a guard's pill on the "Hours this week" strip. */
export const WEEKLY_HOURS_WARNING = 72;

export function hoursPillText(rosterHours: RosterHours): string {
  return rosterHours.overLimit
    ? `${rosterHours.hours} h · over ${WEEKLY_HOURS_WARNING}`
    : `${rosterHours.hours} h`;
}

const BLOCK_REASON_TEXT: Record<string, string> = {
  // Words for a refusal the platform sends without a number (not designed).
  ROSTER_CONSECUTIVE_HOURS: "too many hours in a row",
  ROSTER_OVERLAP: "already on another shift",
  GATE_CLOSED: "the gate is closed",
};

/**
 * The line under a candidate's name: "Free · 48 h this week · usually the
 * walk gate", "Free until 7 pm · already at 84 h this week", "On until
 * 4 pm · would be 14 hours in a row".
 */
export function candidateReasonLine(
  candidate: RosterCandidate,
  slotGateName: string,
  isOverWeeklyLimit: boolean,
): string {
  if (!candidate.selectable && candidate.blockReason) {
    const blockText =
      candidate.blockReason === "ROSTER_CONSECUTIVE_HOURS" &&
      candidate.consecutiveHours
        ? `would be ${candidate.consecutiveHours} hours in a row`
        : (BLOCK_REASON_TEXT[candidate.blockReason] ?? "can’t take this shift");
    // The platform sometimes puts the same reason in `availability`.
    return candidate.availability.toLowerCase() === blockText.toLowerCase()
      ? candidate.availability
      : `${candidate.availability} · ${blockText}`;
  }
  const reasonParts = [
    candidate.availability,
    isOverWeeklyLimit
      ? `already at ${candidate.hoursThisWeek} h this week`
      : `${candidate.hoursThisWeek} h this week`,
  ];
  if (!isOverWeeklyLimit && candidate.usualGate === slotGateName) {
    reasonParts.push(`usually ${gatePhrase(slotGateName)}`);
  }
  return reasonParts.join(" · ");
}

export const REPEAT_OPTIONS: { value: ShiftRepeat; label: string }[] = [
  { value: "NONE", label: "Just this day" },
  { value: "DAILY_THIS_WEEK", label: "Every day this week" },
  { value: "WEEKLY", label: "Every week" },
];

/** "Walk gate · Thu 24 Dec · Evening: unassigned → Chika" (estate PRD 6.7). */
export function rosterChangeText(rosterChange: RosterChange): string {
  const dayNoon = noonOf(rosterChange.date);
  const dayText = `${new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    weekday: "short",
  }).format(new Date(dayNoon))} ${formatDayAndMonth(dayNoon)}`;
  const guardName = rosterChange.guardName
    ? firstNameOf(rosterChange.guardName)
    : "unassigned";
  const previousGuardName = rosterChange.previousGuardName
    ? firstNameOf(rosterChange.previousGuardName)
    : "unassigned";
  const whatChanged =
    rosterChange.change === "UNASSIGNED"
      ? `${previousGuardName} → unassigned`
      : `${previousGuardName} → ${guardName}`;
  return `${rosterChange.gateName} · ${dayText} · ${rosterChange.template}: ${whatChanged}`;
}

const COPY_SKIP_REASON_TEXT: Record<RosterCopySkippedShift["reason"], string> =
  {
    SLOT_TAKEN: "the slot already has a guard",
    GUARD_REMOVED: "the guard is no longer on the team",
    GATE_NOT_IN_USE: "the gate is no longer in use",
    ROSTER_OVERLAP: "the guard is on another shift then",
    ROSTER_CONSECUTIVE_HOURS: "it would be 14 hours or more in a row",
  };

/**
 * "Walk gate · Thu 24 Dec · Evening · Chika: the slot already has a
 * guard": an assignment "Copy last week" left out, with its reason.
 */
export function copySkippedText(skippedShift: RosterCopySkippedShift): string {
  const dayNoon = noonOf(skippedShift.date);
  const dayText = `${new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    weekday: "short",
  }).format(new Date(dayNoon))} ${formatDayAndMonth(dayNoon)}`;
  const slotParts = [skippedShift.gateName, dayText];
  if (skippedShift.template) {
    slotParts.push(skippedShift.template);
  }
  slotParts.push(firstNameOf(skippedShift.guardName));
  const reasonText =
    COPY_SKIP_REASON_TEXT[skippedShift.reason] ?? "it could not be copied";
  return `${slotParts.join(" · ")}: ${reasonText}`;
}

/** Whole and half hours between two instants: 6, 12, 7.5. */
export function hoursBetween(startsAt: string, endsAt: string): number {
  const hours =
    (new Date(endsAt).getTime() - new Date(startsAt).getTime()) /
    MILLISECONDS_PER_HOUR;
  return Math.round(hours * 2) / 2;
}
