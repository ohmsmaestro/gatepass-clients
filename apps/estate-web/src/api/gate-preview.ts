import {
  addDaysToDayKey,
  formatDayAndMonth,
  formatWeekday,
  lagosMinutesOfDay,
  todayDayKey,
} from "@gatepass/core";
import type { ApiError } from "./client/request";
import type {
  GateActivityQuery,
  GateActivityResponse,
  GateActivityRow,
  VisitDetail,
} from "./interfaces/gate";
import type {
  EnrolmentCode,
  EnrolmentCodeStatus,
  Guard,
  GuardCreateRequest,
  GuardCreateResponse,
  GuardDetail,
  GuardDetailTab,
  GuardIncidentRow,
  GuardListQuery,
  GuardListResponse,
  GuardPinResetResponse,
  GuardRow,
  GuardSetupCodeResponse,
  GuardShiftRow,
  GuardUpdateRequest,
} from "./interfaces/guards";
import type {
  ActiveEmergencyAlert,
  Overview,
  OverviewRange,
  OverviewSeriesPoint,
} from "./interfaces/overview";
import {
  type PreviewResult,
  previewTenancies,
  previewUnitDetail,
} from "./people-preview";
import { readPreviewGates, setPreviewGateDevice } from "./settings";
import { formatLongDay } from "@/utils/functions/format";

/**
 * Design preview of the gate side of the console (160, 164, 165, 172–177):
 * the artboards' sample data, held in memory so adding a guard, resetting
 * a PIN or enrolling a phone shows on the next screen. Times are today's,
 * so the "Today" views always have their rows.
 */

const LAGOS_OFFSET = "+01:00";
const MILLISECONDS_PER_MINUTE = 60 * 1000;

function previewId(groupCode: string, recordNumber: number): string {
  return `00000000-0000-4000-8000-0000${groupCode}${String(recordNumber).padStart(6, "0")}`;
}

function todayAt(clockTime: string): string {
  return `${todayDayKey()}T${clockTime}:00${LAGOS_OFFSET}`;
}

function notFound<ResponseData>(message: string): PreviewResult<ResponseData> {
  return { error: { status: 404, code: "NOT_FOUND", message } };
}

/* ------------------------------------------------------------------ */
/* Guards (172–175, 177)                                               */
/* ------------------------------------------------------------------ */

interface PreviewGuard {
  guard: Guard;
  isOnShift: boolean;
  shiftToday: string | null;
  entriesToday: number;
  addedOn: string;
  pinChangedOn: string | null;
}

const GATE_1_ID = "00000000-0000-4000-8000-00000000a001";
const GATE_2_ID = "00000000-0000-4000-8000-00000000a002";
const WALK_GATE_ID = "00000000-0000-4000-8000-00000000a003";
/** Musa Abubakar, the guard of 173 · guard detail. */
const MUSA_GUARD_ID = "00000000-0000-4000-8000-000000006001";

function guardId(guardNumber: number): string {
  return `00000000-0000-4000-8000-00000000${6000 + guardNumber}`;
}

function gateNameOf(gateId: string | null): string | null {
  if (gateId === null) {
    return null;
  }
  return readPreviewGates().find((gate) => gate.id === gateId)?.name ?? null;
}

function maskedPhone(phone: string): string {
  return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ••• ${phone.slice(-4)}`;
}

function previewGuard(
  guardNumber: number,
  firstName: string,
  lastName: string,
  phone: string,
  guardFields: Partial<Guard> &
    Partial<Omit<PreviewGuard, "guard">> & { usualGateId: string | null },
): PreviewGuard {
  const {
    isOnShift = false,
    shiftToday = null,
    entriesToday = 0,
    addedOn = "2026-03-02",
    pinChangedOn = "2026-03-02",
    ...recordFields
  } = guardFields;
  return {
    guard: {
      id: guardId(guardNumber),
      firstName,
      lastName,
      name: `${firstName} ${lastName}`,
      phone,
      phoneMasked: maskedPhone(phone),
      role: "GUARD",
      usualGate: gateNameOf(recordFields.usualGateId),
      agencyName: "Halogen Security",
      agencyRef: `HS-${20416 + guardNumber}`,
      guarantor: null,
      status: "ACTIVE",
      joinedOn: addedOn,
      lastActiveAt: `${addDaysToDayKey(todayDayKey(), -1)}T19:0${guardNumber % 10}:00${LAGOS_OFFSET}`,
      version: 1,
      ...recordFields,
    },
    isOnShift,
    shiftToday,
    entriesToday,
    addedOn,
    pinChangedOn,
  };
}

const DAY_SHIFT = "Day · 7 am – 7 pm";
const NIGHT_SHIFT = "Night · 7 pm – 7 am";

let previewGuards: PreviewGuard[] = [
  previewGuard(1, "Musa", "Abubakar", "+2348031124410", {
    usualGateId: GATE_1_ID,
    isOnShift: true,
    shiftToday: DAY_SHIFT,
    entriesToday: 31,
    lastActiveAt: todayAt("14:20"),
    pinChangedOn: "2026-11-03",
  }),
  previewGuard(2, "Ibrahim", "Sule", "+2348052210921", {
    usualGateId: GATE_2_ID,
    isOnShift: true,
    shiftToday: DAY_SHIFT,
    entriesToday: 19,
    lastActiveAt: todayAt("13:52"),
  }),
  previewGuard(3, "Grace", "Okon", "+2349024481180", {
    usualGateId: WALK_GATE_ID,
    isOnShift: true,
    shiftToday: "8 am – 4 pm",
    entriesToday: 12,
    lastActiveAt: todayAt("14:19"),
    addedOn: "2026-04-09",
  }),
  previewGuard(4, "Bayo", "Ojo", "+2348037712214", {
    usualGateId: null,
    role: "SECURITY_LEAD",
    shiftToday: NIGHT_SHIFT,
    lastActiveAt: todayAt("07:04"),
  }),
  previewGuard(5, "Adamu", "Eze", "+2348163353390", {
    usualGateId: GATE_2_ID,
    shiftToday: NIGHT_SHIFT,
    lastActiveAt: todayAt("07:02"),
  }),
  previewGuard(6, "Chika", "Nwosu", "+2348167740921", {
    usualGateId: WALK_GATE_ID,
    shiftToday: "Evening · 4 – 10 pm",
    status: "SETUP_PENDING",
    lastActiveAt: null,
    addedOn: `${todayDayKey().slice(0, 4)}-12-22`,
    pinChangedOn: null,
    agencyRef: "HS-22918",
  }),
  previewGuard(7, "Tunde", "Bello", "+2348034410077", {
    usualGateId: GATE_1_ID,
    shiftToday: NIGHT_SHIFT,
  }),
  previewGuard(8, "Emeka", "Obi", "+2348059913342", {
    usualGateId: GATE_1_ID,
  }),
  previewGuard(9, "Sani", "Danjuma", "+2348065527718", {
    usualGateId: GATE_2_ID,
  }),
  previewGuard(10, "Peter", "Udo", "+2349031186605", {
    usualGateId: WALK_GATE_ID,
  }),
  previewGuard(11, "Kunle", "Ajayi", "+2348027730194", {
    usualGateId: GATE_1_ID,
  }),
  previewGuard(12, "Yusuf", "Garba", "+2348149902263", {
    usualGateId: GATE_2_ID,
  }),
  previewGuard(13, "Blessing", "Etim", "+2347036641859", {
    usualGateId: WALK_GATE_ID,
  }),
  previewGuard(14, "Joseph", "Akpan", "+2348093357421", {
    usualGateId: GATE_1_ID,
  }),
];

/** Rows a page holds on the artboard: "Showing 1–6 of 14 guards". */
const PREVIEW_GUARDS_PAGE_SIZE = 6;

function guardRowOf(previewRecord: PreviewGuard): GuardRow {
  const { guard } = previewRecord;
  return {
    id: guard.id,
    name: guard.name,
    phoneMasked: guard.phoneMasked,
    role: guard.role,
    usualGate: guard.usualGate,
    shiftToday: previewRecord.shiftToday,
    status: guard.status,
    onShift: previewRecord.isOnShift,
    entriesToday: previewRecord.entriesToday,
    lastActiveAt: guard.lastActiveAt,
    addedOn: previewRecord.addedOn,
  };
}

function isOffDuty(previewRecord: PreviewGuard): boolean {
  return previewRecord.guard.status === "ACTIVE" && !previewRecord.isOnShift;
}

export function previewGuardList(
  guardListQuery: GuardListQuery,
): GuardListResponse {
  const searchText = guardListQuery.search.trim().toLowerCase();
  const matchingGuards = previewGuards.filter(
    ({ guard }) =>
      (guardListQuery.gateId === "" ||
        guard.usualGateId === guardListQuery.gateId) &&
      (searchText === "" ||
        guard.name.toLowerCase().includes(searchText) ||
        guard.phone.includes(searchText.replace(/\s/g, ""))),
  );
  const tabGuards = matchingGuards.filter((previewRecord) => {
    switch (guardListQuery.tab) {
      case "ON_SHIFT":
        return previewRecord.isOnShift;
      case "OFF":
        return isOffDuty(previewRecord);
      case "SETUP_PENDING":
        return previewRecord.guard.status !== "ACTIVE";
      default:
        return true;
    }
  });
  const firstRow = (guardListQuery.page - 1) * PREVIEW_GUARDS_PAGE_SIZE;
  return {
    items: tabGuards
      .slice(firstRow, firstRow + PREVIEW_GUARDS_PAGE_SIZE)
      .map(guardRowOf),
    page: guardListQuery.page,
    size: PREVIEW_GUARDS_PAGE_SIZE,
    total: tabGuards.length,
    tabCounts: {
      all: matchingGuards.length,
      onShift: matchingGuards.filter((previewRecord) => previewRecord.isOnShift)
        .length,
      off: matchingGuards.filter(isOffDuty).length,
      setupPending: matchingGuards.filter(
        (previewRecord) => previewRecord.guard.status !== "ACTIVE",
      ).length,
    },
  };
}

function findGuard(soughtGuardId: string): PreviewGuard | undefined {
  return previewGuards.find(({ guard }) => guard.id === soughtGuardId);
}

function replaceGuard(changedRecord: PreviewGuard) {
  previewGuards = previewGuards.map((previewRecord) =>
    previewRecord.guard.id === changedRecord.guard.id
      ? changedRecord
      : previewRecord,
  );
}

/** Monday of the week a day falls in, as a day key. */
function mondayOf(dayKey: string): string {
  const weekday = new Date(`${dayKey}T12:00:00${LAGOS_OFFSET}`).getUTCDay();
  return addDaysToDayKey(dayKey, weekday === 0 ? -6 : 1 - weekday);
}

const WORKING_DAYS_PER_WEEK = 5;

/** Monday to Friday at the guard's usual gate; the weekend is off. */
function weekRosterOf(previewRecord: PreviewGuard): GuardShiftRow[] {
  const { guard } = previewRecord;
  if (previewRecord.shiftToday === null) {
    return [];
  }
  const today = todayDayKey();
  const isNight = previewRecord.shiftToday.startsWith("Night");
  return Array.from({ length: WORKING_DAYS_PER_WEEK }, (_, dayNumber) => {
    const shiftDay = addDaysToDayKey(mondayOf(today), dayNumber);
    let state: GuardShiftRow["state"] = "PUBLISHED";
    if (shiftDay < today) {
      state = "COMPLETED";
    } else if (shiftDay === today && previewRecord.isOnShift) {
      state = "SIGNED_IN";
    }
    return {
      shiftId: previewId("5f", Number(guard.id.slice(-2)) * 10 + dayNumber),
      date: shiftDay,
      gateName: guard.usualGate ?? "Gate 1",
      template: isNight ? "Night" : "Day",
      startsAt: `${shiftDay}T${isNight ? "19" : "07"}:00:00${LAGOS_OFFSET}`,
      endsAt: isNight
        ? `${addDaysToDayKey(shiftDay, 1)}T07:00:00${LAGOS_OFFSET}`
        : `${shiftDay}T19:00:00${LAGOS_OFFSET}`,
      state,
    };
  });
}

const MUSA_INCIDENTS: GuardIncidentRow[] = [
  {
    id: previewId("1c", 412),
    reference: "INC-0412",
    tag: "SOS",
    title: "Emergency alert at Gate 1",
    context: "Security threat · raised by Musa",
    raisedAt: todayAt("14:48"),
    category: "EMERGENCY",
    owner: { userId: null, name: "Bayo Ojo" },
    status: "OPEN",
  },
  {
    id: previewId("1c", 411),
    reference: "INC-0411",
    tag: "ID",
    title: "Refused ID at Gate 1",
    context: "Delivery rider for House 7",
    raisedAt: todayAt("14:31"),
    category: "GATE",
    owner: { userId: null, name: "Funmi Adeyemi" },
    status: "OPEN",
  },
  {
    id: previewId("1c", 398),
    reference: "INC-0398",
    tag: "VIS",
    title: "Visitor argued at Gate 1",
    context: "Guest of House 31",
    raisedAt: `${addDaysToDayKey(todayDayKey(), -9)}T18:12:00${LAGOS_OFFSET}`,
    category: "VISIT",
    owner: { userId: null, name: "Funmi Adeyemi" },
    status: "CLOSED",
  },
];

export function previewGuardDetail(
  soughtGuardId: string,
  tab: GuardDetailTab,
): PreviewResult<GuardDetail> {
  const previewRecord = findGuard(soughtGuardId);
  if (!previewRecord || previewRecord.guard.status === "REMOVED") {
    return notFound("This guard no longer exists.");
  }
  const isMusa = soughtGuardId === MUSA_GUARD_ID;
  const shortName = shortNameOf(previewRecord.guard.name);
  // Newest first, as the platform sends it.
  const guardLog = previewGateRows().filter(
    (gateActivityRow) => gateActivityRow.guard === shortName,
  );
  const weekRoster = weekRosterOf(previewRecord);
  const hoursThisWeek = weekRoster.length * 12;
  return {
    data: {
      guard: previewRecord.guard,
      stats: {
        entriesToday: previewRecord.entriesToday,
        turnedAwayToday: isMusa ? 2 : 0,
        avgCheckMs: 200,
        shiftsThisWeek: weekRoster.length,
        hoursThisWeek,
        incidentsThisMonth: isMusa ? 3 : 0,
        entriesThisWeek: isMusa ? 214 : previewRecord.entriesToday * 5,
        rosteredHoursThisWeek: hoursThisWeek,
        missedSignIns: 0,
      },
      onShift: previewRecord.isOnShift,
      pin: {
        set: previewRecord.pinChangedOn !== null,
        changedAt:
          previewRecord.pinChangedOn === null
            ? null
            : `${previewRecord.pinChangedOn}T09:00:00+01:00`,
      },
      ...(tab === "OVERVIEW"
        ? { todayLog: guardLog.slice(0, 5), weekRoster }
        : {}),
      ...(tab === "GATE_LOG" ? { todayLog: guardLog } : {}),
      ...(tab === "SHIFTS" ? { weekRoster } : {}),
      ...(tab === "INCIDENTS"
        ? { incidents: isMusa ? MUSA_INCIDENTS : [] }
        : {}),
    },
  };
}

const PHONE_IN_USE_ERROR: ApiError = {
  status: 409,
  code: "GUARD_PHONE_IN_USE",
  message: "A guard with this number already exists.",
};

function isPhoneInUse(phone: string, exceptGuardId?: string): boolean {
  return previewGuards.some(
    ({ guard }) =>
      guard.id !== exceptGuardId &&
      guard.status !== "REMOVED" &&
      guard.phone === phone,
  );
}

function fourDigits(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function hoursFromNow(hours: number): string {
  return new Date(
    Date.now() + hours * 60 * MILLISECONDS_PER_MINUTE,
  ).toISOString();
}

export function previewCreateGuard(
  guardRequest: GuardCreateRequest,
): PreviewResult<GuardCreateResponse> {
  if (isPhoneInUse(guardRequest.phone)) {
    return { error: PHONE_IN_USE_ERROR };
  }
  const createdRecord = previewGuard(
    previewGuards.length + 1,
    guardRequest.firstName,
    guardRequest.lastName,
    guardRequest.phone,
    {
      usualGateId: guardRequest.usualGateId ?? null,
      role: guardRequest.role,
      status: "SETUP_PENDING",
      agencyName: guardRequest.agencyName ?? null,
      agencyRef: guardRequest.agencyRef ?? null,
      guarantor: guardRequest.guarantor ?? null,
      lastActiveAt: null,
      addedOn: todayDayKey(),
      pinChangedOn: null,
    },
  );
  previewGuards = [...previewGuards, createdRecord];
  return {
    data: {
      guard: createdRecord.guard,
      setupCode: `CHK-${fourDigits()}`,
      expiresAt: hoursFromNow(24),
    },
  };
}

export function previewUpdateGuard(
  soughtGuardId: string,
  guardChanges: GuardUpdateRequest,
): PreviewResult<Guard> {
  const previewRecord = findGuard(soughtGuardId);
  if (!previewRecord) {
    return notFound("This guard no longer exists.");
  }
  const mergedGuard: Guard = { ...previewRecord.guard, ...guardChanges };
  const updatedGuard: Guard = {
    ...mergedGuard,
    name: `${mergedGuard.firstName} ${mergedGuard.lastName}`,
    usualGate: gateNameOf(mergedGuard.usualGateId),
    version: previewRecord.guard.version + 1,
  };
  replaceGuard({ ...previewRecord, guard: updatedGuard });
  return { data: updatedGuard };
}

export function previewRemoveGuard(
  soughtGuardId: string,
  isForced: boolean,
): PreviewResult<Guard> {
  const previewRecord = findGuard(soughtGuardId);
  if (!previewRecord) {
    return notFound("This guard no longer exists.");
  }
  if (previewRecord.isOnShift && !isForced) {
    return {
      error: {
        status: 409,
        code: "GUARD_ON_SHIFT",
        message: "This guard is on shift now.",
      },
    };
  }
  const removedGuard: Guard = { ...previewRecord.guard, status: "REMOVED" };
  previewGuards = previewGuards.filter(
    ({ guard }) => guard.id !== soughtGuardId,
  );
  return { data: removedGuard };
}

export function previewResetGuardPin(
  soughtGuardId: string,
): PreviewResult<GuardPinResetResponse> {
  const previewRecord = findGuard(soughtGuardId);
  if (!previewRecord) {
    return notFound("This guard no longer exists.");
  }
  replaceGuard({
    ...previewRecord,
    isOnShift: false,
    pinChangedOn: null,
    guard: { ...previewRecord.guard, status: "PIN_RESET" },
  });
  return {
    data: {
      resetCode:
        soughtGuardId === MUSA_GUARD_ID ? "RST-9034" : `RST-${fourDigits()}`,
      phoneMasked: previewRecord.guard.phoneMasked,
      expiresAt: hoursFromNow(24),
    },
  };
}

export function previewGuardSetupCode(
  soughtGuardId: string,
): PreviewResult<GuardSetupCodeResponse> {
  return findGuard(soughtGuardId)
    ? {
        data: { setupCode: `CHK-${fourDigits()}`, expiresAt: hoursFromNow(24) },
      }
    : notFound("This guard no longer exists.");
}

/* ------------------------------------------------------------------ */
/* Gate phones (172, 176)                                              */
/* ------------------------------------------------------------------ */

const ENROLMENT_MINUTES = 15;
/** The preview's phone "types the code" on the third status check. */
const POLLS_UNTIL_ENROLLED = 3;
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

interface PreviewEnrolment {
  codeId: string;
  gateId: string;
  expiresAt: string;
  pollCount: number;
  isVoided: boolean;
}

let previewEnrolments: PreviewEnrolment[] = [];

function randomLetters(letterCount: number): string {
  return Array.from({ length: letterCount }, () =>
    CODE_LETTERS.charAt(Math.floor(Math.random() * CODE_LETTERS.length)),
  ).join("");
}

export function previewCreateEnrolmentCode(
  gateId: string,
): PreviewResult<EnrolmentCode> {
  const gate = readPreviewGates().find(
    (candidateGate) => candidateGate.id === gateId,
  );
  if (!gate) {
    return notFound("This gate no longer exists.");
  }
  // A new code for a gate stops the one before it.
  previewEnrolments = previewEnrolments.map((enrolment) =>
    enrolment.gateId === gateId ? { ...enrolment, isVoided: true } : enrolment,
  );
  const enrolment: PreviewEnrolment = {
    codeId: previewId("ec", previewEnrolments.length + 1),
    gateId,
    expiresAt: new Date(
      Date.now() + ENROLMENT_MINUTES * MILLISECONDS_PER_MINUTE,
    ).toISOString(),
    pollCount: 0,
    isVoided: false,
  };
  previewEnrolments = [...previewEnrolments, enrolment];
  return {
    data: {
      codeId: enrolment.codeId,
      code: `PLM-${gate.tag}-${randomLetters(3)}`,
      expiresAt: enrolment.expiresAt,
      ...(gate.device
        ? {
            replaces: {
              model: gate.device.model,
              enrolledOn: gate.device.enrolledOn,
            },
          }
        : {}),
    },
  };
}

export function previewEnrolmentStatus(
  codeId: string,
): PreviewResult<EnrolmentCodeStatus> {
  const enrolment = previewEnrolments.find(
    (candidate) => candidate.codeId === codeId,
  );
  if (!enrolment) {
    return notFound("This code no longer exists.");
  }
  if (enrolment.isVoided) {
    return { data: { status: "VOIDED" } };
  }
  if (new Date(enrolment.expiresAt).getTime() <= Date.now()) {
    return { data: { status: "EXPIRED" } };
  }
  enrolment.pollCount += 1;
  if (enrolment.pollCount < POLLS_UNTIL_ENROLLED) {
    return { data: { status: "WAITING" } };
  }
  const device = {
    id: previewId("d0", previewEnrolments.length + 10),
    model: "Tecno Spark 20",
    enrolledOn: todayDayKey(),
    online: true,
    batteryPct: 97,
    lastSyncAt: new Date().toISOString(),
    pendingEvents: 0,
  };
  setPreviewGateDevice(enrolment.gateId, device);
  enrolment.isVoided = true;
  return { data: { status: "ENROLLED", device } };
}

export function previewRevokeGateDevice(deviceId: string): PreviewResult<null> {
  const gate = readPreviewGates().find(
    (candidateGate) => candidateGate.device?.id === deviceId,
  );
  if (!gate) {
    return notFound("This phone is no longer enrolled.");
  }
  setPreviewGateDevice(gate.id, null);
  return { data: null };
}

/* ------------------------------------------------------------------ */
/* Gate activity (164) and visits (165)                                */
/* ------------------------------------------------------------------ */

/** Rows a page holds on the artboard: "Showing 1–8 of 118 entries today". */
const PREVIEW_GATE_PAGE_SIZE = 8;
/** Kemi Bello's visit: the open drawer of 165 · visit detail. */
const KEMI_VISIT_ID = previewId("f2", 4);

function shortNameOf(fullName: string): string {
  const [firstName = "", lastName = ""] = fullName.split(" ");
  return lastName ? `${firstName} ${lastName.charAt(0)}.` : firstName;
}

function gateRow(
  rowNumber: number,
  clockTime: string,
  rowFields: Pick<
    GateActivityRow,
    | "visitor"
    | "unitLabel"
    | "gate"
    | "guard"
    | "statusKind"
    | "category"
    | "passTypeLabel"
  > &
    Partial<GateActivityRow> & { isRefusal?: boolean },
): GateActivityRow {
  const { isRefusal = false, ...gateFields } = rowFields;
  return {
    visitId: isRefusal ? null : previewId("f2", rowNumber),
    eventId: isRefusal ? previewId("e2", rowNumber) : null,
    time: todayAt(clockTime),
    plate: null,
    stayedMinutes: null,
    status: "",
    detail: null,
    leftAt: null,
    incidentReference: null,
    ...gateFields,
  };
}

/** The eight rows of the artboard, newest first. */
function artboardGateRows(): GateActivityRow[] {
  return [
    gateRow(1, "14:44", {
      visitor: "Tolu Adeyemi",
      unitLabel: "House 12",
      gate: "Gate 1",
      guard: "Musa A.",
      statusKind: "TURNED_AWAY",
      category: "WALK_IN",
      passTypeLabel: "Walk-in",
      detail: "no pass",
      isRefusal: true,
    }),
    gateRow(2, "14:31", {
      visitor: "Dispatch rider",
      unitLabel: "House 7",
      gate: "Gate 1",
      guard: "Musa A.",
      plate: "LND 482 KJ",
      statusKind: "INCIDENT",
      category: "DELIVERY",
      passTypeLabel: "Delivery",
      detail: "refused ID",
      incidentReference: "INC-0411",
      isRefusal: true,
    }),
    gateRow(3, "14:17", {
      visitor: "Chinedu Eze",
      unitLabel: "House 7",
      gate: "Gate 1",
      guard: "Musa A.",
      stayedMinutes: 155,
      statusKind: "OVERSTAYED",
      category: "WALK_IN",
      passTypeLabel: "Walk-in",
      detail: "plumber",
    }),
    gateRow(4, "14:14", {
      visitor: "Kemi Bello",
      unitLabel: "House 12",
      gate: "Gate 1",
      guard: "Musa A.",
      plate: "KJA 221 HG",
      stayedMinutes: 38,
      statusKind: "INSIDE",
      category: "GUEST",
      passTypeLabel: "Guest pass",
      detail: "482 913",
    }),
    gateRow(5, "13:40", {
      visitor: "Ada’s 30th · 17 of 25",
      unitLabel: "House 12",
      gate: "Gate 1",
      guard: "Musa A.",
      statusKind: "EVENT_LIVE",
      category: "EVENT_GUEST",
      passTypeLabel: "Event pass",
      detail: "shared code",
    }),
    gateRow(6, "12:40", {
      visitor: "Jumia rider",
      unitLabel: "House 21",
      gate: "Gate 2",
      guard: "Ibrahim S.",
      plate: "EPE 113 XA",
      stayedMinutes: 9,
      statusKind: "LEFT",
      category: "DELIVERY",
      passTypeLabel: "Delivery",
      detail: "9 min",
      leftAt: todayAt("12:49"),
    }),
    gateRow(7, "08:02", {
      visitor: "Mama Ada",
      unitLabel: "House 12",
      gate: "Walk gate",
      guard: "Grace O.",
      stayedMinutes: 410,
      statusKind: "INSIDE",
      category: "STAFF",
      passTypeLabel: "Staff pass",
      detail: "cleaner",
    }),
    gateRow(8, "06:05", {
      visitor: "Musa (driver)",
      unitLabel: "House 12",
      gate: "Gate 2",
      guard: "Bayo O.",
      plate: "KJA 908 AB",
      statusKind: "LEFT",
      category: "STAFF",
      passTypeLabel: "Staff pass",
      detail: "driver",
      leftAt: todayAt("06:20"),
    }),
  ];
}

const FILLER_VISITORS = [
  "Segun Ade",
  "Halima Yusuf",
  "Obinna Okeke",
  "Ruth Daniel",
  "Femi Kuti",
  "Ngozi Eze",
  "David Mark",
  "Zainab Bello",
  "Uche Obi",
  "Amaka Nwosu",
  "Bola Tinu",
];
const FILLER_GATES = [
  { gate: "Gate 1", guard: "Musa A." },
  { gate: "Gate 2", guard: "Ibrahim S." },
  { gate: "Walk gate", guard: "Grace O." },
];
/** With the artboard's 8 rows: "All 118". */
const FILLER_ROW_COUNT = 110;
/** Fillers this recent are still inside: with the artboard's rows, "Inside 23". */
const FILLER_INSIDE_COUNT = 23;
const FIRST_FILLER_MINUTE = 12 * 60 + 30;
const FILLER_STEP_MINUTES = 4;

function clockOf(minutesOfDay: number): string {
  const hours = String(Math.floor(minutesOfDay / 60)).padStart(2, "0");
  const minutes = String(minutesOfDay % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * The rest of the day's log, made up so the tabs carry the artboard's
 * counts: 21 deliveries, 8 walk-ins and 23 people inside in all.
 */
function fillerGateRows(): GateActivityRow[] {
  return Array.from({ length: FILLER_ROW_COUNT }, (_, fillerNumber) => {
    const isDelivery = fillerNumber % 6 === 1;
    const isWalkIn = fillerNumber % 18 === 3;
    const isInside = fillerNumber < FILLER_INSIDE_COUNT && !isDelivery;
    const enteredMinute =
      FIRST_FILLER_MINUTE - fillerNumber * FILLER_STEP_MINUTES;
    const stayedMinutes = isDelivery ? 8 : 35 + (fillerNumber % 7) * 10;
    const gateAndGuard = FILLER_GATES[fillerNumber % FILLER_GATES.length];
    const visitor = isDelivery
      ? "Delivery rider"
      : (FILLER_VISITORS[fillerNumber % FILLER_VISITORS.length] ?? "Guest");
    let category: GateActivityRow["category"] = "GUEST";
    let passTypeLabel = "Guest pass";
    if (isDelivery) {
      category = "DELIVERY";
      passTypeLabel = "Delivery";
    } else if (isWalkIn) {
      category = "WALK_IN";
      passTypeLabel = "Walk-in";
    } else if (fillerNumber % 5 === 0) {
      category = "STAFF";
      passTypeLabel = "Staff pass";
    }
    return gateRow(9 + fillerNumber, clockOf(enteredMinute), {
      visitor,
      unitLabel: `House ${1 + ((fillerNumber * 7) % 40)}`,
      gate: gateAndGuard?.gate ?? "Gate 1",
      guard: gateAndGuard?.guard ?? "Musa A.",
      stayedMinutes: isInside ? null : stayedMinutes,
      statusKind: isInside ? "INSIDE" : "LEFT",
      category,
      passTypeLabel,
      detail: isDelivery ? `${stayedMinutes} min` : null,
      leftAt: isInside ? null : todayAt(clockOf(enteredMinute + stayedMinutes)),
    });
  });
}

function previewGateRows(): GateActivityRow[] {
  return [...artboardGateRows(), ...fillerGateRows()];
}

const INSIDE_KINDS: readonly GateActivityRow["statusKind"][] = [
  "INSIDE",
  "OVERSTAYED",
  "EVENT_LIVE",
];
const REFUSED_KINDS: readonly GateActivityRow["statusKind"][] = [
  "TURNED_AWAY",
  "INCIDENT",
];

function isOnTab(
  gateActivityRow: GateActivityRow,
  tab: GateActivityQuery["tab"],
): boolean {
  switch (tab) {
    case "INSIDE":
      return INSIDE_KINDS.includes(gateActivityRow.statusKind);
    case "WALK_INS":
      return gateActivityRow.category === "WALK_IN";
    case "DELIVERIES":
      return gateActivityRow.category === "DELIVERY";
    case "TURNED_AWAY":
      return REFUSED_KINDS.includes(gateActivityRow.statusKind);
    default:
      return true;
  }
}

export function previewGateActivity(
  gateActivityQuery: GateActivityQuery,
): GateActivityResponse {
  const today = todayDayKey();
  const coversToday = gateActivityQuery.date
    ? gateActivityQuery.date === today
    : gateActivityQuery.from <= today && today <= gateActivityQuery.to;
  const searchText = gateActivityQuery.search.trim().toLowerCase();
  const gateName = gateNameOf(gateActivityQuery.gateId || null);
  const guardRecord = findGuard(gateActivityQuery.guardId);
  const guardName = guardRecord ? shortNameOf(guardRecord.guard.name) : null;
  const unitResult = gateActivityQuery.unitId
    ? previewUnitDetail(gateActivityQuery.unitId)
    : null;
  const unitLabel =
    unitResult && "data" in unitResult ? unitResult.data.unit.label : null;

  // Only today has entries in the preview; another day reads as empty.
  const matchingRows = (coversToday ? previewGateRows() : []).filter(
    (gateActivityRow) =>
      (gateActivityQuery.gateId === "" || gateActivityRow.gate === gateName) &&
      (gateActivityQuery.guardId === "" ||
        gateActivityRow.guard === guardName) &&
      (gateActivityQuery.unitId === "" ||
        gateActivityRow.unitLabel === unitLabel) &&
      (searchText === "" ||
        [
          gateActivityRow.visitor,
          gateActivityRow.plate ?? "",
          gateActivityRow.detail ?? "",
        ].some((searchedText) =>
          searchedText
            .toLowerCase()
            .replace(/\s/g, "")
            .includes(searchText.replace(/\s/g, "")),
        )),
  );
  const tabRows = matchingRows.filter((gateActivityRow) =>
    isOnTab(gateActivityRow, gateActivityQuery.tab),
  );
  const countOnTab = (tab: GateActivityQuery["tab"]) =>
    matchingRows.filter((gateActivityRow) => isOnTab(gateActivityRow, tab))
      .length;
  const firstRow = (gateActivityQuery.page - 1) * PREVIEW_GATE_PAGE_SIZE;

  return {
    items: tabRows.slice(firstRow, firstRow + PREVIEW_GATE_PAGE_SIZE),
    page: gateActivityQuery.page,
    size: PREVIEW_GATE_PAGE_SIZE,
    total: tabRows.length,
    tabCounts: {
      all: matchingRows.length,
      inside: countOnTab("INSIDE"),
      walkIns: countOnTab("WALK_INS"),
      deliveries: countOnTab("DELIVERIES"),
      turnedAway: countOnTab("TURNED_AWAY"),
    },
    kpis: coversToday
      ? {
          entries: 118,
          changePct: 12,
          insideNow: { visitors: 16, staff: 5, riders: 2 },
          turnedAway: { walkInDeclined: 1, refusedId: 1 },
          avgCheckMs: 200,
          offlinePct: 92,
        }
      : {
          entries: 0,
          changePct: 0,
          insideNow: { visitors: 0, staff: 0, riders: 0 },
          turnedAway: { walkInDeclined: 0, refusedId: 0 },
          avgCheckMs: 0,
          offlinePct: 0,
        },
  };
}

function hostOf(unitLabel: string): VisitDetail["host"] {
  const tenancy = previewTenancies().find(
    (candidate) => candidate.unitLabel === unitLabel,
  );
  return tenancy
    ? {
        tenancyId: tenancy.tenancyId,
        name: tenancy.tenantName,
        role: "Tenant",
        unitLabel,
        phone: "+2348034127781",
      }
    : {
        tenancyId: previewId("7e", 0),
        name: `Resident of ${unitLabel}`,
        role: "Tenant",
        unitLabel,
      };
}

/** The drawer of the artboard: Kemi Bello, guest of House 12. */
function kemiVisitDetail(): VisitDetail {
  return {
    id: KEMI_VISIT_ID,
    visitor: "Kemi Bello",
    category: "GUEST",
    partySize: 1,
    visitNo: 4,
    status: "INSIDE",
    overstayed: false,
    photo: {
      // The artboard draws a striped stand-in: the preview has no image.
      url: "",
      takenBy: "Musa",
      deleteOn: addDaysToDayKey(todayDayKey(), 30),
    },
    host: {
      ...hostOf("House 12"),
      name: "Adaeze Obi",
      role: "Tenant",
      phone: "+2348034127781",
    },
    pass: {
      gateCode: "482913",
      type: "GUEST",
      entryRule: "SINGLE",
      validFrom: todayAt("14:00"),
      validUntil: todayAt("18:00"),
      sharedVia: "WHATSAPP",
    },
    checkIn: {
      at: todayAt("14:14"),
      gate: "Gate 1",
      guard: "Musa A.",
      idHeld: false,
      idType: null,
    },
    vehicle: {
      plate: "KJA 221 HG",
      description: "grey Corolla",
      checked: true,
    },
    verifiedMode: "OFFLINE",
    verifyMs: 200,
    flags: [],
    timeline: [
      {
        type: "CREATED",
        title: "Pass made by Adaeze",
        at: todayAt("13:52"),
        sub: "In the tenant app",
        tone: "NAVY",
      },
      {
        type: "SHARED",
        title: "Shared on WhatsApp",
        at: todayAt("13:52"),
        sub: null,
        tone: "GREY",
      },
      {
        type: "OPENED",
        title: "Kemi opened the pass",
        at: todayAt("13:58"),
        sub: null,
        tone: "GREY",
      },
      {
        type: "CHECKED_IN",
        title: "Checked in at Gate 1",
        at: todayAt("14:14"),
        sub: "Musa A. · photo taken",
        tone: "GREEN",
      },
    ],
  };
}

const PASS_TYPES: Partial<
  Record<GateActivityRow["category"], NonNullable<VisitDetail["pass"]>["type"]>
> = {
  GUEST: "GUEST",
  DELIVERY: "DELIVERY",
  STAFF: "STAFF",
  EVENT_GUEST: "EVENT",
};

/** How long the visitor has been inside, and when the photo was taken. */
function withStayAndPhotoTime(visit: VisitDetail): VisitDetail {
  const checkedInAt = new Date(visit.checkIn.at).getTime();
  return {
    ...visit,
    stayedMinutes: Math.max(0, Math.floor((Date.now() - checkedInAt) / 60_000)),
    photo: visit.photo ? { ...visit.photo, takenAt: visit.checkIn.at } : null,
  };
}

export function previewVisitDetail(
  visitId: string,
): PreviewResult<VisitDetail> {
  const previewResult = previewVisitDetailRecord(visitId);
  return "error" in previewResult
    ? previewResult
    : { data: withStayAndPhotoTime(previewResult.data) };
}

function previewVisitDetailRecord(visitId: string): PreviewResult<VisitDetail> {
  if (visitId === KEMI_VISIT_ID) {
    return { data: kemiVisitDetail() };
  }
  const gateActivityRow = previewGateRows().find(
    (candidateRow) => candidateRow.visitId === visitId,
  );
  if (!gateActivityRow) {
    return notFound("This visit no longer exists.");
  }
  const passType = PASS_TYPES[gateActivityRow.category];
  const hasLeft = gateActivityRow.statusKind === "LEFT";
  return {
    data: {
      id: visitId,
      visitor: gateActivityRow.visitor,
      category: gateActivityRow.category,
      partySize: 1,
      visitNo: 1 + (Number(visitId.slice(-2)) % 4),
      status: hasLeft ? "LEFT" : "INSIDE",
      overstayed: gateActivityRow.statusKind === "OVERSTAYED",
      // Walk-ins are photographed at the gate; a pass holder is not.
      photo:
        gateActivityRow.category === "WALK_IN"
          ? {
              url: "",
              takenBy: gateActivityRow.guard.split(" ")[0] ?? "the guard",
              deleteOn: addDaysToDayKey(todayDayKey(), 30),
            }
          : null,
      host: hostOf(gateActivityRow.unitLabel),
      pass: passType
        ? {
            gateCode: String(300000 + Number(visitId.slice(-4)) * 37).slice(
              0,
              6,
            ),
            type: passType,
            entryRule: passType === "STAFF" ? "MULTIPLE" : "SINGLE",
            validFrom: todayAt("06:00"),
            validUntil: todayAt("22:00"),
            sharedVia: passType === "GUEST" ? "WHATSAPP" : null,
          }
        : null,
      checkIn: {
        at: gateActivityRow.time,
        gate: gateActivityRow.gate,
        guard: gateActivityRow.guard,
        idHeld: gateActivityRow.category === "WALK_IN",
        idType: gateActivityRow.category === "WALK_IN" ? "NIN_SLIP" : null,
      },
      vehicle: gateActivityRow.plate
        ? { plate: gateActivityRow.plate, description: null, checked: true }
        : null,
      verifiedMode: "ONLINE",
      verifyMs: 300,
      flags: [],
      timeline: [
        {
          type: "CHECKED_IN",
          title: `Checked in at ${gateActivityRow.gate}`,
          at: gateActivityRow.time,
          sub: gateActivityRow.guard,
          tone: "GREEN",
        },
        ...(gateActivityRow.leftAt
          ? [
              {
                type: "CHECKED_OUT",
                title: `Left through ${gateActivityRow.gate}`,
                at: gateActivityRow.leftAt,
                sub: null,
                tone: "GREY" as const,
              },
            ]
          : []),
      ],
    },
  };
}

/* ------------------------------------------------------------------ */
/* Overview (160)                                                      */
/* ------------------------------------------------------------------ */

const HOURLY_ENTRIES = [
  3, 2, 1, 1, 2, 6, 18, 34, 28, 16, 14, 19, 22, 17, 15, 18, 24, 31, 26, 14, 9,
  6, 4, 3,
];
const MINUTES_PER_HOUR = 60;
const WEEK_ENTRIES = [131, 124, 142, 118, 109, 96, 118];

let previewEmergency: ActiveEmergencyAlert | null = {
  incidentId: previewId("1c", 412),
  gateName: "Gate 1",
  raisedByFirstName: "Musa",
  raisedAt: todayAt("14:48"),
  seenBy: [],
};

/**
 * The artboard's hourly counts, split around the real clock (the artboard
 * reads 2:52 pm) so the "Now" line always sits on the solid bar.
 */
function hourlySeries(): OverviewSeriesPoint[] {
  const currentHour = Math.floor(
    lagosMinutesOfDay(new Date()) / MINUTES_PER_HOUR,
  );
  return HOURLY_ENTRIES.map((count, hour) => {
    let kind: OverviewSeriesPoint["kind"] = "EXPECTED";
    if (hour < currentHour) {
      kind = "PAST";
    } else if (hour === currentHour) {
      kind = "CURRENT";
    }
    return { bucket: `${String(hour).padStart(2, "0")}:00`, count, kind };
  });
}

function dailySeries(dayCount: number): OverviewSeriesPoint[] {
  const today = todayDayKey();
  return Array.from({ length: dayCount }, (_, dayNumber) => {
    const isToday = dayNumber === dayCount - 1;
    return {
      bucket: addDaysToDayKey(today, dayNumber - (dayCount - 1)),
      count:
        WEEK_ENTRIES[(dayNumber + WEEK_ENTRIES.length - (dayCount % 7)) % 7] ??
        100,
      kind: isToday ? ("CURRENT" as const) : ("PAST" as const),
    };
  });
}

function busiestDay(series: OverviewSeriesPoint[]): Overview["busiest"] {
  const busiestPoint = series.reduce((busiest, point) =>
    point.count > busiest.count ? point : busiest,
  );
  return {
    label: `${formatWeekday(`${busiestPoint.bucket}T12:00:00${LAGOS_OFFSET}`)} ${formatDayAndMonth(`${busiestPoint.bucket}T12:00:00${LAGOS_OFFSET}`)}`,
    count: busiestPoint.count,
  };
}

export function previewOverview(range: OverviewRange): Overview {
  const daySeries =
    range === "TODAY" ? null : dailySeries(range === "D7" ? 7 : 30);
  return {
    greetingSubtitle: `${formatLongDay(new Date())} · all 3 gates staffed until 4 pm`,
    emergencies: previewEmergency ? [previewEmergency] : [],
    insideNow: { total: 23, visitors: 16, staff: 5, deliveries: 2 },
    entriesToday: { count: 118, changePct: 12, turnedAway: 2, walkIns: 8 },
    serviceCharge: {
      pct: 78,
      collectedKobo: 507_000_000,
      billedKobo: 645_000_000,
    },
    openIncidents: {
      count: 2,
      urgent: 1,
      byCategory: { emergency: 1, gate: 1, visit: 0, estate: 0 },
      urgentByCategory: { emergency: 1, gate: 0, visit: 0, estate: 0 },
    },
    entriesSeries: daySeries ?? hourlySeries(),
    busiest: daySeries ? busiestDay(daySeries) : { label: "7–8 am", count: 34 },
    typeSplit: [
      { category: "GUEST", label: "Guests", count: 64, pct: 54 },
      { category: "STAFF", label: "Staff", count: 25, pct: 21 },
      { category: "DELIVERY", label: "Deliveries", count: 21, pct: 18 },
      { category: "WALK_IN", label: "Walk-ins", count: 8, pct: 7 },
    ],
    attention: [
      {
        type: "ROSTER_GAP",
        severity: "WARNING",
        title: "Walk gate has no guard from 4 pm",
        detail: "Chika is free and on the roster",
        target: {
          route: "/roster",
          params: { assign: `${WALK_GATE_ID}:${todayDayKey()}:EVENING` },
        },
      },
      {
        type: "LANDLORD_INVITES",
        severity: "INFO",
        title: "3 landlord invites waiting",
        detail: "1 expired · House 31",
        target: { route: "/landlords", params: { tab: "INVITES" } },
      },
      {
        type: "LEVY_ARREARS",
        severity: "WARNING",
        title: "19 houses owe the Q1 service charge",
        detail: "₦1.43m · due 1 Jan · reminders are automatic",
        target: {
          route: "/levies/:id",
          params: { id: previewId("1e", 1), tab: "OWES" },
        },
      },
      {
        type: "GATE_PHONE_OFFLINE",
        // The artboard draws this row with a grey stripe.
        severity: "INFO",
        title: "Gate 2 phone is offline",
        detail: "Last sync 1:52 pm · 4 entries waiting",
        target: { route: "/guards", params: {} },
      },
    ],
    liveActivity: [
      {
        at: todayAt("14:48"),
        tone: "RED",
        title: "Emergency alert",
        context: "Gate 1 · Musa · security threat",
        target: {
          route: "/incidents/:id",
          params: { id: previewId("1c", 412) },
        },
      },
      {
        at: todayAt("14:31"),
        tone: "AMBER",
        title: "Refused ID",
        context: "Gate 1 · delivery rider for House 7",
        target: {
          route: "/incidents/:id",
          params: { id: previewId("1c", 411) },
        },
      },
      {
        at: todayAt("14:17"),
        tone: "GREEN",
        title: "Walk-in approved",
        context: "Chinedu Eze · House 7 · by Tunde Ojo",
        target: {
          route: "/gate-activity/visits/:id",
          params: { id: previewId("f2", 3) },
        },
      },
      {
        at: todayAt("14:14"),
        tone: "GREEN",
        title: "Checked in",
        context: "Kemi Bello · guest of House 12",
        target: {
          route: "/gate-activity/visits/:id",
          params: { id: KEMI_VISIT_ID },
        },
      },
      {
        at: todayAt("13:52"),
        tone: "GREY",
        title: "Gate 2 offline",
        context: "4 entries waiting to sync",
        target: { route: "/guards", params: {} },
      },
      {
        at: todayAt("13:30"),
        tone: "GREEN",
        title: "Levy paid",
        context: "House 22 · ₦75,000 · Chioma Nnaji",
        target: { route: "/levies/:id", params: { id: previewId("1e", 1) } },
      },
    ],
    gates: [
      {
        gateId: GATE_1_ID,
        name: "Gate 1 · Main",
        online: true,
        line: "Musa A. · battery 86%",
        scans: 46,
      },
      {
        gateId: GATE_2_ID,
        name: "Gate 2 · Back road",
        online: false,
        line: "Ibrahim S. · offline since 1:52 pm",
        scans: 31,
      },
      {
        gateId: WALK_GATE_ID,
        name: "Walk gate",
        online: true,
        line: "Grace O. · on until 4:00 pm",
        scans: 41,
      },
    ],
    collections: [
      {
        levyId: previewId("1e", 1),
        name: "Service charge · Q1",
        paid: 67,
        billed: 86,
        pct: 78,
      },
      {
        levyId: previewId("1e", 2),
        name: "Waste levy · Dec",
        paid: 80,
        billed: 86,
        pct: 93,
      },
      {
        levyId: previewId("1e", 3),
        name: "Water · Dec",
        paid: 78,
        billed: 78,
        pct: 100,
      },
    ],
    nextReminderOn: `${Number(todayDayKey().slice(0, 4)) + 1}-01-01`,
  };
}

/** "Respond" on the emergency banner: the signed-in user has seen the alert. */
export function previewMarkIncidentSeen(incidentId: string): void {
  if (
    previewEmergency?.incidentId === incidentId &&
    !previewEmergency.seenBy.includes("Funmi")
  ) {
    previewEmergency = {
      ...previewEmergency,
      seenBy: [...previewEmergency.seenBy, "Funmi"],
    };
  }
}

/** Closing the alert's incident clears it; "Undo" puts it back (171). */
export function setPreviewEmergency(
  emergencyAlert: ActiveEmergencyAlert | null,
): void {
  previewEmergency = emergencyAlert;
}

/** The open emergency alert, for the preview's navigation counts. */
export function readPreviewEmergency(): ActiveEmergencyAlert | null {
  return previewEmergency;
}
