/**
 * Design preview of the shift roster (178 · Shift roster, 179 · assign
 * shift, 180 · published): the artboard's grid, held in memory so that
 * assigning, changing, copying and publishing show on the page. The
 * guards and gates are those of the guards preview, so Musa, Chika and
 * the walk gate are the same people and places on every page.
 *
 * The current week is the artboard's week moved to today: the walk gate
 * has no guard this evening and one change waits to be published. The
 * week after is fully planned; weeks further ahead are empty, so "Copy
 * last week" has something to do.
 */
import {
  addDaysToDayKey,
  firstNameOf,
  lagosDayKey,
  todayDayKey,
} from "@gatepass/core";
import { previewGuardList } from "./gate-preview";
import type {
  Roster,
  RosterCandidate,
  RosterCandidateQuery,
  RosterChange,
  RosterCopyResponse,
  RosterCopySkippedShift,
  RosterPublication,
  RosterPublishResponse,
  RosterSlot,
  RosterTone,
  Shift,
  ShiftCreateRequest,
  ShiftState,
  ShiftTemplate,
  ShiftUpdate,
  ShiftWarning,
} from "./interfaces/roster";
import type { PreviewResult } from "./people-preview";
import { readPreviewGates } from "./settings";
import {
  DAYS_PER_WEEK,
  WEEKLY_HOURS_WARNING,
  gatePhrase,
  hoursBetween,
  mondayOf,
  shortClock,
  weekDaysOf,
} from "@/utils/functions/roster";

const LAGOS_OFFSET = "+01:00";
/** An assignment that makes this many hours in a row is refused (estate PRD D-27). */
const CONSECUTIVE_HOURS_LIMIT = 14;
const MANAGER_NAME = "Funmi Adeyemi";

const GATE_1_ID = "00000000-0000-4000-8000-00000000a001";
const GATE_2_ID = "00000000-0000-4000-8000-00000000a002";
const WALK_GATE_ID = "00000000-0000-4000-8000-00000000a003";

function guardId(guardNumber: number): string {
  return `00000000-0000-4000-8000-00000000${6000 + guardNumber}`;
}

const MUSA = guardId(1);
const IBRAHIM = guardId(2);
const GRACE = guardId(3);
const BAYO = guardId(4);
const ADAMU = guardId(5);
const CHIKA = guardId(6);

/** Signed in on a gate phone today, as on 172 · Guards & gates. */
const SIGNED_IN_TODAY = [MUSA, IBRAHIM, GRACE];

const GUARD_TONES: Record<string, RosterTone> = {
  [MUSA]: "GREEN",
  [BAYO]: "NAVY",
  [IBRAHIM]: "BLUE",
  [ADAMU]: "PURPLE",
  [GRACE]: "AMBER",
  [CHIKA]: "GREY",
};
const OTHER_TONES: readonly RosterTone[] = ["GREEN", "BLUE", "PURPLE", "AMBER"];

/* ------------------------------------------------------------------ */
/* Shift patterns                                                      */
/* ------------------------------------------------------------------ */

interface PreviewTemplate {
  gateId: string;
  name: string;
  /** "07:00"; an end at or before the start is the next morning. */
  startsAt: string;
  endsAt: string;
  /** Days the gate is open for this pattern, Monday = 0. */
  openDays: readonly number[];
  /** The artboard's guard per day, Monday to Sunday. */
  weekGuards: readonly (string | null)[];
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [0, 1, 2, 3, 4];

function weekOf(weekdayGuard: string, weekendGuard: string | null): string[] {
  return [
    weekdayGuard,
    weekdayGuard,
    weekdayGuard,
    weekdayGuard,
    weekdayGuard,
    ...(weekendGuard ? [weekendGuard, weekendGuard] : []),
  ];
}

const PREVIEW_TEMPLATES: readonly PreviewTemplate[] = [
  {
    gateId: GATE_1_ID,
    name: "Day",
    startsAt: "07:00",
    endsAt: "19:00",
    openDays: EVERY_DAY,
    weekGuards: weekOf(MUSA, ADAMU),
  },
  {
    gateId: GATE_1_ID,
    name: "Night",
    startsAt: "19:00",
    endsAt: "07:00",
    openDays: EVERY_DAY,
    weekGuards: weekOf(BAYO, CHIKA),
  },
  {
    gateId: GATE_2_ID,
    name: "Day",
    startsAt: "07:00",
    endsAt: "19:00",
    openDays: EVERY_DAY,
    weekGuards: weekOf(IBRAHIM, GRACE),
  },
  {
    gateId: GATE_2_ID,
    name: "Night",
    startsAt: "19:00",
    endsAt: "07:00",
    openDays: EVERY_DAY,
    weekGuards: weekOf(ADAMU, BAYO),
  },
  {
    gateId: WALK_GATE_ID,
    name: "Day",
    startsAt: "08:00",
    endsAt: "16:00",
    openDays: WEEKDAYS,
    weekGuards: weekOf(GRACE, null),
  },
  {
    gateId: WALK_GATE_ID,
    name: "Evening",
    startsAt: "16:00",
    endsAt: "22:00",
    openDays: WEEKDAYS,
    weekGuards: weekOf(CHIKA, null),
  },
];

/* ------------------------------------------------------------------ */
/* The store                                                           */
/* ------------------------------------------------------------------ */

interface PreviewShift {
  id: string;
  gateId: string;
  template: string;
  date: string;
  startsAt: string;
  endsAt: string;
  guardId: string | null;
  state: ShiftState;
  version: number;
}

interface PreviewWeek {
  weekStart: string;
  shifts: PreviewShift[];
  /** Drafts since the last publish: "N changes not published". */
  pendingChanges: RosterChange[];
  wasPublished: boolean;
  lastPublicationId: string | null;
}

/**
 * The shift patterns as `GET /estate/shift-templates` sends them. The
 * gate editor replaces the list; the preview roster grid keeps drawing
 * the artboard's patterns.
 */
let previewShiftTemplateList: ShiftTemplate[] | null = null;

export function previewShiftTemplates(): ShiftTemplate[] {
  if (previewShiftTemplateList === null) {
    previewShiftTemplateList = PREVIEW_TEMPLATES.map(
      (template, templateIndex) => ({
        id: `00000000-0000-4000-8000-0000000005${String(templateIndex).padStart(2, "0")}`,
        gateId: template.gateId,
        name: template.name,
        startsAt: template.startsAt,
        endsAt: template.endsAt,
        // Monday = 0 here; the contract counts ISO weekdays from 1.
        daysOfWeek: template.openDays.map((weekdayIndex) => weekdayIndex + 1),
      }),
    );
  }
  return previewShiftTemplateList;
}

export function previewReplaceShiftTemplates(
  shiftTemplates: ShiftTemplate[],
): ShiftTemplate[] {
  previewShiftTemplateList = shiftTemplates.map(
    (shiftTemplate, templateIndex) => ({
      ...shiftTemplate,
      id:
        shiftTemplate.id ??
        `00000000-0000-4000-8000-0000000006${String(templateIndex).padStart(2, "0")}`,
    }),
  );
  return previewShiftTemplateList;
}

const previewWeeks = new Map<string, PreviewWeek>();
const previewPublications = new Map<string, RosterPublication>();

/** `gate:day:TEMPLATE`, the form the overview's "Assign" link uses. */
function shiftIdOf(gateId: string, date: string, template: string): string {
  return `${gateId}:${date}:${template.toUpperCase()}`;
}

function timeOn(date: string, clockTime: string): string {
  return `${date}T${clockTime}:00${LAGOS_OFFSET}`;
}

function templateHours(template: PreviewTemplate, date: string) {
  const endsNextDay = template.endsAt <= template.startsAt;
  return {
    startsAt: timeOn(date, template.startsAt),
    endsAt: timeOn(
      endsNextDay ? addDaysToDayKey(date, 1) : date,
      template.endsAt,
    ),
  };
}

function buildWeek(weekStart: string): PreviewWeek {
  const today = todayDayKey();
  const currentWeekStart = mondayOf(today);
  const nextWeekStart = addDaysToDayKey(currentWeekStart, DAYS_PER_WEEK);
  const isPlanned = weekStart <= nextWeekStart;
  const isCurrentWeek = weekStart === currentWeekStart;
  const lastWeekDay = addDaysToDayKey(weekStart, DAYS_PER_WEEK - 1);
  const pendingChanges: RosterChange[] = [];
  const shifts: PreviewShift[] = [];

  for (const template of PREVIEW_TEMPLATES) {
    weekDaysOf(weekStart).forEach((date, dayNumber) => {
      if (!template.openDays.includes(dayNumber)) {
        return;
      }
      const shiftId = shiftIdOf(template.gateId, date, template.name);
      let assignedGuardId = isPlanned
        ? (template.weekGuards[dayNumber] ?? null)
        : null;
      let state: ShiftState = "PUBLISHED";
      if (date < today) {
        state = "COMPLETED";
      } else if (
        date === today &&
        assignedGuardId !== null &&
        template.name === "Day" &&
        SIGNED_IN_TODAY.includes(assignedGuardId)
      ) {
        state = "SIGNED_IN";
      }
      // 178: the walk gate has no guard this evening.
      const isTodaysGap =
        isCurrentWeek &&
        date === today &&
        template.gateId === WALK_GATE_ID &&
        template.name === "Evening";
      if (isTodaysGap) {
        assignedGuardId = null;
      }
      // 178: "1 change not published", the week's last night at Gate 1.
      const isWaitingDraft =
        isCurrentWeek &&
        date === lastWeekDay &&
        template.gateId === GATE_1_ID &&
        template.name === "Night";
      if (isWaitingDraft && assignedGuardId !== null) {
        state = "DRAFT";
        pendingChanges.push({
          shiftId,
          gateName: gateNameOf(template.gateId),
          date,
          template: template.name,
          change: "ASSIGNED",
          guardName: guardNameOf(assignedGuardId),
          previousGuardName: null,
        });
      }
      shifts.push({
        id: shiftId,
        gateId: template.gateId,
        template: template.name,
        date,
        ...templateHours(template, date),
        guardId: assignedGuardId,
        state: assignedGuardId === null ? "DRAFT" : state,
        version: 1,
      });
    });
  }

  return {
    weekStart,
    shifts,
    pendingChanges,
    wasPublished: isPlanned,
    lastPublicationId: null,
  };
}

function readWeek(weekStart: string): PreviewWeek {
  let previewWeek = previewWeeks.get(weekStart);
  if (!previewWeek) {
    previewWeek = buildWeek(weekStart);
    previewWeeks.set(weekStart, previewWeek);
  }
  return previewWeek;
}

function findShift(shiftId: string): PreviewShift | undefined {
  const date = shiftId.split(":")[1] ?? "";
  for (const previewWeek of [
    readWeek(mondayOf(date || todayDayKey())),
    ...previewWeeks.values(),
  ]) {
    const previewShift = previewWeek.shifts.find(
      (candidateShift) => candidateShift.id === shiftId,
    );
    if (previewShift) {
      return previewShift;
    }
  }
  return undefined;
}

/* ------------------------------------------------------------------ */
/* Guards and gates                                                    */
/* ------------------------------------------------------------------ */

interface PreviewRosterGuard {
  id: string;
  name: string;
  usualGate: string | null;
}

/** Every guard of the guards preview, including ones added this session. */
function readGuards(): PreviewRosterGuard[] {
  const guards: PreviewRosterGuard[] = [];
  let page = 1;
  let total = Infinity;
  while (guards.length < total) {
    const guardPage = previewGuardList({
      tab: "ALL",
      gateId: "",
      search: "",
      page,
    });
    total = guardPage.total;
    if (guardPage.items.length === 0) {
      break;
    }
    for (const guardRow of guardPage.items) {
      guards.push({
        id: guardRow.id,
        name: guardRow.name,
        usualGate: guardRow.usualGate,
      });
    }
    page += 1;
  }
  return guards;
}

function guardNameOf(guardIdValue: string): string {
  return (
    readGuards().find((guard) => guard.id === guardIdValue)?.name ?? "A guard"
  );
}

function gateNameOf(gateId: string): string {
  return readPreviewGates().find((gate) => gate.id === gateId)?.name ?? "Gate";
}

function toneOf(guardIdValue: string): RosterTone {
  return (
    GUARD_TONES[guardIdValue] ??
    OTHER_TONES[Number(guardIdValue.slice(-2)) % OTHER_TONES.length] ??
    "GREEN"
  );
}

/** A guard's shifts in the week of a day and the weeks either side. */
function shiftsOfGuard(guardIdValue: string, date: string): PreviewShift[] {
  const weekStart = mondayOf(date);
  return [
    addDaysToDayKey(weekStart, -DAYS_PER_WEEK),
    weekStart,
    addDaysToDayKey(weekStart, DAYS_PER_WEEK),
  ].flatMap((nearWeekStart) =>
    readWeek(nearWeekStart).shifts.filter(
      (previewShift) =>
        previewShift.guardId === guardIdValue &&
        previewShift.state !== "CANCELLED",
    ),
  );
}

function weekHoursOf(guardIdValue: string, weekStart: string): number {
  return readWeek(weekStart)
    .shifts.filter(
      (previewShift) =>
        previewShift.guardId === guardIdValue &&
        previewShift.state !== "CANCELLED",
    )
    .reduce(
      (hours, previewShift) =>
        hours + hoursBetween(previewShift.startsAt, previewShift.endsAt),
      0,
    );
}

function timeOf(timestamp: string): number {
  return new Date(timestamp).getTime();
}

/* ------------------------------------------------------------------ */
/* Who's free                                                          */
/* ------------------------------------------------------------------ */

interface SlotCheck {
  /** On another shift when the slot starts. */
  busyShift: PreviewShift | undefined;
  /** A shift that starts before the slot ends. */
  laterShift: PreviewShift | undefined;
  /** A shift that ends exactly as the slot starts. */
  previousShift: PreviewShift | undefined;
  /** Hours in a row the slot would make with the shifts either side. */
  consecutiveHours: number;
}

function checkSlot(
  guardIdValue: string,
  startsAt: string,
  endsAt: string,
  ignoredShiftId: string | null,
): SlotCheck {
  const slotStart = timeOf(startsAt);
  const slotEnd = timeOf(endsAt);
  const otherShifts = shiftsOfGuard(guardIdValue, lagosDayKey(startsAt)).filter(
    (previewShift) => previewShift.id !== ignoredShiftId,
  );
  const previousShift = otherShifts.find(
    (previewShift) => timeOf(previewShift.endsAt) === slotStart,
  );
  const nextShift = otherShifts.find(
    (previewShift) => timeOf(previewShift.startsAt) === slotEnd,
  );
  return {
    busyShift: otherShifts.find(
      (previewShift) =>
        timeOf(previewShift.startsAt) <= slotStart &&
        slotStart < timeOf(previewShift.endsAt),
    ),
    laterShift: otherShifts.find(
      (previewShift) =>
        slotStart < timeOf(previewShift.startsAt) &&
        timeOf(previewShift.startsAt) < slotEnd,
    ),
    previousShift,
    consecutiveHours:
      hoursBetween(startsAt, endsAt) +
      (previousShift
        ? hoursBetween(previousShift.startsAt, previousShift.endsAt)
        : 0) +
      (nextShift ? hoursBetween(nextShift.startsAt, nextShift.endsAt) : 0),
  };
}

/**
 * A month of the sample roster: the weeks that touch it, cut to its days.
 * Gaps, drafts and hours are the first week's; the calendar reads slots.
 */
export function previewRosterMonth(month: string): Roster {
  const firstDay = `${month}-01`;
  const weekStarts: string[] = [];
  for (
    let weekStart = mondayOf(firstDay);
    weekStart.slice(0, 7) <= month;
    weekStart = addDaysToDayKey(weekStart, DAYS_PER_WEEK)
  ) {
    weekStarts.push(weekStart);
  }
  const weeks = weekStarts.map((weekStart) => previewRoster(weekStart));
  const firstWeek = weeks[0] ?? previewRoster(mondayOf(firstDay));
  return {
    ...firstWeek,
    gates: firstWeek.gates.map((gateRows) => ({
      gate: gateRows.gate,
      slots: weeks
        .flatMap(
          (week) =>
            week.gates.find(
              (weekGateRows) => weekGateRows.gate.id === gateRows.gate.id,
            )?.slots ?? [],
        )
        .filter((rosterSlot) => rosterSlot.date.startsWith(month)),
    })),
  };
}

export function previewRosterCandidates(
  candidateQuery: RosterCandidateQuery,
): RosterCandidate[] {
  const weekStart = mondayOf(lagosDayKey(candidateQuery.startsAt));
  const slotGateName = gateNameOf(candidateQuery.gateId);
  const rosteredGuardIds = new Set(
    readWeek(weekStart).shifts.map((previewShift) => previewShift.guardId),
  );
  const candidates: (RosterCandidate & { isRostered: boolean })[] = [];

  for (const guard of readGuards()) {
    const isRostered = rosteredGuardIds.has(guard.id);
    if (!isRostered && guard.usualGate !== slotGateName) {
      continue;
    }
    const slotCheck = checkSlot(
      guard.id,
      candidateQuery.startsAt,
      candidateQuery.endsAt,
      null,
    );
    // On another gate when the slot starts: not free at all.
    if (slotCheck.busyShift) {
      continue;
    }
    const isChainTooLong =
      slotCheck.consecutiveHours >= CONSECUTIVE_HOURS_LIMIT &&
      slotCheck.consecutiveHours >
        hoursBetween(candidateQuery.startsAt, candidateQuery.endsAt);
    let availability = "Free";
    if (isChainTooLong && slotCheck.previousShift) {
      availability = `On until ${shortClock(slotCheck.previousShift.endsAt)}`;
    } else if (slotCheck.laterShift) {
      availability = `Free until ${shortClock(slotCheck.laterShift.startsAt)}`;
    }
    candidates.push({
      guardId: guard.id,
      name: guard.name,
      availability,
      hoursThisWeek: weekHoursOf(guard.id, weekStart),
      usualGate: guard.usualGate,
      selectable: !isChainTooLong,
      blockReason: isChainTooLong ? "ROSTER_CONSECUTIVE_HOURS" : null,
      ...(isChainTooLong
        ? { consecutiveHours: slotCheck.consecutiveHours }
        : {}),
      isRostered,
    });
  }

  return candidates
    .sort(
      (firstCandidate, secondCandidate) =>
        Number(secondCandidate.selectable) -
          Number(firstCandidate.selectable) ||
        Number(secondCandidate.usualGate === slotGateName) -
          Number(firstCandidate.usualGate === slotGateName) ||
        Number(secondCandidate.isRostered) - Number(firstCandidate.isRostered),
    )
    .map((candidate): RosterCandidate => {
      const offeredCandidate: RosterCandidate & { isRostered?: boolean } = {
        ...candidate,
      };
      delete offeredCandidate.isRostered;
      return offeredCandidate;
    });
}

/* ------------------------------------------------------------------ */
/* The grid                                                            */
/* ------------------------------------------------------------------ */

export function previewRoster(weekStart: string): Roster {
  const previewWeek = readWeek(weekStart);
  const today = todayDayKey();
  const now = Date.now();
  const guards = readGuards();
  const weekDays = weekDaysOf(weekStart);

  const gates = readPreviewGates()
    .filter((gate) =>
      PREVIEW_TEMPLATES.some((template) => template.gateId === gate.id),
    )
    .map((gate) => ({
      gate: { id: gate.id, name: gate.name },
      slots: PREVIEW_TEMPLATES.filter(
        (template) => template.gateId === gate.id,
      ).flatMap((template) =>
        weekDays.map((date): RosterSlot => {
          const previewShift = previewWeek.shifts.find(
            (candidateShift) =>
              candidateShift.gateId === gate.id &&
              candidateShift.template === template.name &&
              candidateShift.date === date,
          );
          if (!previewShift) {
            return {
              shiftId: null,
              template: template.name,
              date,
              ...templateHours(template, date),
              guard: null,
              state: null,
              tone: "GREY",
              isToday: date === today,
              gateClosed: true,
            };
          }
          const guard = guards.find(
            (candidateGuard) => candidateGuard.id === previewShift.guardId,
          );
          return {
            shiftId: previewShift.id,
            template: template.name,
            date,
            startsAt: previewShift.startsAt,
            endsAt: previewShift.endsAt,
            guard: guard ? { id: guard.id, name: guard.name } : null,
            state: guard ? previewShift.state : null,
            tone: guard ? toneOf(guard.id) : "GREY",
            isToday: date === today,
            gateClosed: false,
            version: previewShift.version,
          };
        }),
      ),
    }));

  // Hours per guard, in the order the guards first appear in the week.
  const orderedGuardIds: string[] = [];
  for (const date of weekDays) {
    for (const previewShift of previewWeek.shifts) {
      if (
        previewShift.date === date &&
        previewShift.guardId !== null &&
        !orderedGuardIds.includes(previewShift.guardId)
      ) {
        orderedGuardIds.push(previewShift.guardId);
      }
    }
  }

  const isCurrentWeek = weekStart === mondayOf(today);
  const gaps = isCurrentWeek
    ? previewWeek.shifts
        .filter(
          (previewShift) =>
            previewShift.guardId === null && timeOf(previewShift.endsAt) > now,
        )
        .sort(
          (firstShift, secondShift) =>
            timeOf(firstShift.startsAt) - timeOf(secondShift.startsAt),
        )
        .map((previewShift) => {
          const suggestedCandidate = previewRosterCandidates({
            gateId: previewShift.gateId,
            startsAt: previewShift.startsAt,
            endsAt: previewShift.endsAt,
          }).find(
            (candidate) =>
              candidate.selectable && candidate.availability === "Free",
          );
          return {
            gateId: previewShift.gateId,
            shiftId: previewShift.id,
            startsAt: previewShift.startsAt,
            suggestedGuard: suggestedCandidate
              ? {
                  id: suggestedCandidate.guardId,
                  firstName: firstNameOf(suggestedCandidate.name),
                }
              : null,
          };
        })
    : [];

  const unpublishedChanges = previewWeek.pendingChanges.length;
  return {
    gates,
    unpublishedChanges,
    publication: {
      state:
        previewWeek.wasPublished && unpublishedChanges === 0
          ? "PUBLISHED"
          : "DRAFT",
      unpublishedChanges,
      lastPublicationId: previewWeek.lastPublicationId,
    },
    gaps,
    hours: orderedGuardIds.map((orderedGuardId) => {
      const hours = weekHoursOf(orderedGuardId, weekStart);
      return {
        guard: { id: orderedGuardId, name: guardNameOf(orderedGuardId) },
        weekStart,
        hours,
        overLimit: hours > WEEKLY_HOURS_WARNING,
      };
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Writing the roster                                                  */
/* ------------------------------------------------------------------ */

function refusal<ResponseData>(
  code: string,
  message: string,
): PreviewResult<ResponseData> {
  return { error: { status: 409, code, message } };
}

function notFound<ResponseData>(): PreviewResult<ResponseData> {
  return {
    error: {
      status: 404,
      code: "NOT_FOUND",
      message: "This shift no longer exists.",
    },
  };
}

function shiftOf(previewShift: PreviewShift, warnings: ShiftWarning[]): Shift {
  return {
    id: previewShift.id,
    gateId: previewShift.gateId,
    guardId: previewShift.guardId,
    templateId: null,
    startsAt: previewShift.startsAt,
    endsAt: previewShift.endsAt,
    state: previewShift.state,
    publishedAt:
      previewShift.state === "PUBLISHED" ? new Date().toISOString() : null,
    signedInAt: null,
    signedOutAt: null,
    unrostered: false,
    version: previewShift.version,
    warnings,
  };
}

/** Why a guard cannot work the hours, or `null` when they can. */
function refusalFor(
  guardIdValue: string,
  startsAt: string,
  endsAt: string,
  ignoredShiftId: string | null,
): { code: string; message: string } | null {
  const firstName = firstNameOf(guardNameOf(guardIdValue));
  const slotStart = timeOf(startsAt);
  const slotEnd = timeOf(endsAt);
  const overlappingShift = shiftsOfGuard(
    guardIdValue,
    lagosDayKey(startsAt),
  ).find(
    (previewShift) =>
      previewShift.id !== ignoredShiftId &&
      timeOf(previewShift.startsAt) < slotEnd &&
      slotStart < timeOf(previewShift.endsAt),
  );
  if (overlappingShift) {
    return {
      code: "ROSTER_OVERLAP",
      message: `${firstName} is on ${gatePhrase(gateNameOf(overlappingShift.gateId))} from ${shortClock(overlappingShift.startsAt)}.`,
    };
  }
  const slotCheck = checkSlot(guardIdValue, startsAt, endsAt, ignoredShiftId);
  if (
    slotCheck.consecutiveHours >= CONSECUTIVE_HOURS_LIMIT &&
    slotCheck.consecutiveHours > hoursBetween(startsAt, endsAt)
  ) {
    return {
      code: "ROSTER_CONSECUTIVE_HOURS",
      message: `That would be ${slotCheck.consecutiveHours} hours in a row for ${firstName}.`,
    };
  }
  return null;
}

function weeklyHoursWarnings(
  guardIdValue: string,
  weekStart: string,
): ShiftWarning[] {
  const hours = weekHoursOf(guardIdValue, weekStart);
  return hours > WEEKLY_HOURS_WARNING
    ? [
        {
          code: "ROSTER_WEEKLY_HOURS",
          message: `${firstNameOf(guardNameOf(guardIdValue))} will be on ${hours} hours this week.`,
        },
      ]
    : [];
}

/** Records a draft, or nothing when the shift was texted to the guard now. */
function recordChange(
  previewShift: PreviewShift,
  change: RosterChange["change"],
  previousGuardId: string | null,
  wasNotifiedNow: boolean,
) {
  if (wasNotifiedNow) {
    return;
  }
  const previewWeek = readWeek(mondayOf(previewShift.date));
  previewWeek.pendingChanges = [
    ...previewWeek.pendingChanges.filter(
      (pendingChange) => pendingChange.shiftId !== previewShift.id,
    ),
    {
      shiftId: previewShift.id,
      gateName: gateNameOf(previewShift.gateId),
      date: previewShift.date,
      template: previewShift.template,
      change,
      guardName: previewShift.guardId
        ? guardNameOf(previewShift.guardId)
        : null,
      previousGuardName: previousGuardId ? guardNameOf(previousGuardId) : null,
    },
  ];
}

function fillShift(
  previewShift: PreviewShift,
  shiftRequest: Pick<ShiftCreateRequest, "guardId" | "notifyNow">,
  hours: { startsAt: string; endsAt: string },
) {
  previewShift.guardId = shiftRequest.guardId;
  previewShift.startsAt = hours.startsAt;
  previewShift.endsAt = hours.endsAt;
  previewShift.state = shiftRequest.notifyNow ? "PUBLISHED" : "DRAFT";
  previewShift.version += 1;
  recordChange(previewShift, "ASSIGNED", null, shiftRequest.notifyNow);
}

export function previewCreateShift(
  shiftRequest: ShiftCreateRequest,
): PreviewResult<Shift> {
  const date = lagosDayKey(shiftRequest.startsAt);
  const openShifts = readWeek(mondayOf(date)).shifts.filter(
    (previewShift) =>
      previewShift.gateId === shiftRequest.gateId &&
      previewShift.date === date &&
      previewShift.guardId === null,
  );
  // The empty slot whose pattern starts nearest the requested hours.
  const emptyShift = openShifts.sort(
    (firstShift, secondShift) =>
      Math.abs(timeOf(firstShift.startsAt) - timeOf(shiftRequest.startsAt)) -
      Math.abs(timeOf(secondShift.startsAt) - timeOf(shiftRequest.startsAt)),
  )[0];
  if (!emptyShift) {
    return refusal(
      "GATE_CLOSED",
      "The gate is closed then, or the slot already has a guard.",
    );
  }
  const guardRefusal = refusalFor(
    shiftRequest.guardId,
    shiftRequest.startsAt,
    shiftRequest.endsAt,
    null,
  );
  if (guardRefusal) {
    return refusal(guardRefusal.code, guardRefusal.message);
  }
  fillShift(emptyShift, shiftRequest, shiftRequest);

  // "Every day this week" and "Every week": the same pattern's empty slots.
  const laterDates =
    shiftRequest.repeat === "DAILY_THIS_WEEK"
      ? weekDaysOf(mondayOf(date)).filter((weekDay) => weekDay > date)
      : shiftRequest.repeat === "WEEKLY"
        ? [addDaysToDayKey(date, DAYS_PER_WEEK)]
        : [];
  const millisecondsFromDayStart =
    timeOf(shiftRequest.startsAt) - timeOf(timeOn(date, "00:00"));
  const shiftLength =
    timeOf(shiftRequest.endsAt) - timeOf(shiftRequest.startsAt);
  for (const laterDate of laterDates) {
    const laterShift = readWeek(mondayOf(laterDate)).shifts.find(
      (previewShift) =>
        previewShift.gateId === emptyShift.gateId &&
        previewShift.template === emptyShift.template &&
        previewShift.date === laterDate &&
        previewShift.guardId === null,
    );
    if (!laterShift) {
      continue;
    }
    const laterStart =
      timeOf(timeOn(laterDate, "00:00")) + millisecondsFromDayStart;
    const laterHours = {
      startsAt: new Date(laterStart).toISOString(),
      endsAt: new Date(laterStart + shiftLength).toISOString(),
    };
    if (
      !refusalFor(
        shiftRequest.guardId,
        laterHours.startsAt,
        laterHours.endsAt,
        null,
      )
    ) {
      fillShift(laterShift, shiftRequest, laterHours);
    }
  }

  return {
    data: shiftOf(
      emptyShift,
      weeklyHoursWarnings(shiftRequest.guardId, mondayOf(date)),
    ),
  };
}

export function previewUpdateShift(
  shiftUpdate: Omit<ShiftUpdate, "version"> & { version?: number },
): PreviewResult<Shift> {
  const { shiftId } = shiftUpdate;
  const shiftChanges = shiftUpdate;
  const previewShift = findShift(shiftId);
  if (!previewShift) {
    return notFound();
  }
  const nextGuardId =
    shiftChanges.guardId === undefined
      ? previewShift.guardId
      : shiftChanges.guardId;
  const nextStartsAt = shiftChanges.startsAt ?? previewShift.startsAt;
  const nextEndsAt = shiftChanges.endsAt ?? previewShift.endsAt;
  if (nextGuardId !== null) {
    const guardRefusal = refusalFor(
      nextGuardId,
      nextStartsAt,
      nextEndsAt,
      shiftId,
    );
    if (guardRefusal) {
      return refusal(guardRefusal.code, guardRefusal.message);
    }
  }
  const previousGuardId = previewShift.guardId;
  const isNotifiedNow = shiftChanges.notifyNow === true && nextGuardId !== null;
  previewShift.guardId = nextGuardId;
  previewShift.startsAt = nextStartsAt;
  previewShift.endsAt = nextEndsAt;
  previewShift.state = isNotifiedNow ? "PUBLISHED" : "DRAFT";
  previewShift.version += 1;
  let change: RosterChange["change"] = "REASSIGNED";
  if (nextGuardId === null) {
    change = "UNASSIGNED";
  } else if (previousGuardId === null) {
    change = "ASSIGNED";
  }
  recordChange(previewShift, change, previousGuardId, isNotifiedNow);
  return {
    data: shiftOf(
      previewShift,
      nextGuardId
        ? weeklyHoursWarnings(nextGuardId, mondayOf(previewShift.date))
        : [],
    ),
  };
}

export function previewUnassignShift(shiftId: string): PreviewResult<Shift> {
  return previewUpdateShift({ shiftId, guardId: null });
}

export function previewCopyLastWeek(
  weekStart: string,
): PreviewResult<RosterCopyResponse> {
  const previewWeek = readWeek(weekStart);
  const lastWeek = readWeek(addDaysToDayKey(weekStart, -DAYS_PER_WEEK));
  const today = todayDayKey();
  let created = 0;
  const skipped: RosterCopySkippedShift[] = [];
  for (const previewShift of previewWeek.shifts) {
    if (previewShift.date < today) {
      continue;
    }
    const lastWeekShift = lastWeek.shifts.find(
      (candidateShift) =>
        candidateShift.gateId === previewShift.gateId &&
        candidateShift.template === previewShift.template &&
        candidateShift.date ===
          addDaysToDayKey(previewShift.date, -DAYS_PER_WEEK),
    );
    if (!lastWeekShift?.guardId) {
      continue;
    }
    const skippedShift = {
      sourceShiftId: lastWeekShift.id,
      gateName: gateNameOf(previewShift.gateId),
      date: previewShift.date,
      template: previewShift.template,
      guardName: guardNameOf(lastWeekShift.guardId),
    };
    if (previewShift.guardId !== null) {
      skipped.push({ ...skippedShift, reason: "SLOT_TAKEN" });
      continue;
    }
    const guardRefusal = refusalFor(
      lastWeekShift.guardId,
      previewShift.startsAt,
      previewShift.endsAt,
      previewShift.id,
    );
    if (guardRefusal) {
      skipped.push({
        ...skippedShift,
        reason:
          guardRefusal.code === "ROSTER_CONSECUTIVE_HOURS"
            ? "ROSTER_CONSECUTIVE_HOURS"
            : "ROSTER_OVERLAP",
      });
      continue;
    }
    fillShift(
      previewShift,
      { guardId: lastWeekShift.guardId, notifyNow: false },
      previewShift,
    );
    created += 1;
  }
  return { data: { created, skipped } };
}

export function previewPublishRoster(
  weekStart: string,
): PreviewResult<RosterPublishResponse> {
  const previewWeek = readWeek(weekStart);
  if (previewWeek.pendingChanges.length === 0) {
    return refusal("ROSTER_NOTHING_TO_PUBLISH", "Nothing to publish.");
  }
  const changes = previewWeek.pendingChanges;
  const notifiedGuardNames = new Set(
    changes.flatMap((rosterChange) =>
      [rosterChange.guardName, rosterChange.previousGuardName].filter(
        (guardName): guardName is string => Boolean(guardName),
      ),
    ),
  );
  const publicationId = `00000000-0000-4000-8000-0000005b${String(previewPublications.size + 1).padStart(4, "0")}`;
  for (const previewShift of previewWeek.shifts) {
    if (previewShift.state === "DRAFT" && previewShift.guardId !== null) {
      previewShift.state = "PUBLISHED";
      previewShift.version += 1;
    }
  }
  previewWeek.pendingChanges = [];
  previewWeek.wasPublished = true;
  previewWeek.lastPublicationId = publicationId;
  previewPublications.set(publicationId, {
    publicationId,
    weekStart,
    publishedAt: new Date().toISOString(),
    publishedBy: { name: MANAGER_NAME },
    guardsNotified: notifiedGuardNames.size,
    changes,
  });
  return {
    data: { publicationId, guardsNotified: notifiedGuardNames.size, changes },
  };
}

export function previewRosterPublication(
  publicationId: string,
): PreviewResult<RosterPublication> {
  const publication = previewPublications.get(publicationId);
  return publication
    ? { data: publication }
    : {
        error: {
          status: 404,
          code: "NOT_FOUND",
          message: "This publication no longer exists.",
        },
      };
}
