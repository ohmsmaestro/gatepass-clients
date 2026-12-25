/**
 * The walk-in flow (SYSTEM_DESIGN section 10): a visitor without a pass,
 * the request to the resident, its escalation ladder and its endings.
 *
 * Pure TypeScript: the screens of 84 to 87 feed this reducer with what the
 * guard does, what the platform says and the passing of time, and draw the
 * state it returns. Nothing here reads a clock or the network.
 */
export type WalkInPurpose = "VISITOR" | "DELIVERY" | "ARTISAN" | "DRIVER";

export type WalkInIdType = "NIN_SLIP" | "DRIVERS_LICENCE" | "VOTERS_CARD";

/** `GuardWalkInStatus` of the contract. */
export type WalkInServerStatus =
  | "PENDING"
  | "CALLING"
  | "ESCALATED"
  | "APPROVED"
  | "DECLINED"
  | "NO_ANSWER"
  | "TURNED_AWAY"
  | "CANCELLED";

export type WalkInCallOutcome = "APPROVED" | "NO_ANSWER" | "RESIDENT_SAID_NO";

/** What a walk-in that did not get in is logged with. */
export type WalkInDenyReason =
  "RESIDENT_DECLINED" | "NO_ANSWER" | "REFUSED_ID" | "WATCHLIST_STOP" | "OTHER";

export const WALK_IN_NAME_MINIMUM_LENGTH = 2;
export const WALK_IN_NAME_MAXIMUM_LENGTH = 60;

/** The platform's ladder: call at 1:30, household at 2:30, expiry at 5:00. */
export const WALK_IN_CALL_AFTER_SECONDS = 90;
export const WALK_IN_HOUSEHOLD_AFTER_SECONDS = 150;
export const WALK_IN_EXPIRES_AFTER_SECONDS = 300;
/** With no status from the platform this long after expiry, assume no answer. */
export const WALK_IN_EXPIRY_GRACE_MILLISECONDS = 3_000;

const MILLISECONDS_PER_SECOND = 1_000;
const MINUTES_PER_DAY = 1_440;

export interface WalkInForm {
  unitId: string | null;
  visitorName: string;
  purpose: WalkInPurpose | null;
  hasPhoto: boolean;
  idType: WalkInIdType | null;
}

export interface WalkInFormRules {
  isPhotoRequired: boolean;
  isIdRequired: boolean;
}

export type WalkInFormProblem =
  | "UNIT_MISSING"
  | "NAME_INVALID"
  | "PURPOSE_MISSING"
  | "PHOTO_REQUIRED"
  | "ID_REQUIRED";

/** What still stops "Ask the resident"; empty when the form can be sent. */
export function walkInFormProblems(
  form: WalkInForm,
  rules: WalkInFormRules,
): WalkInFormProblem[] {
  const problems: WalkInFormProblem[] = [];
  const nameLength = form.visitorName.trim().length;
  if (form.unitId === null) {
    problems.push("UNIT_MISSING");
  }
  if (
    nameLength < WALK_IN_NAME_MINIMUM_LENGTH ||
    nameLength > WALK_IN_NAME_MAXIMUM_LENGTH
  ) {
    problems.push("NAME_INVALID");
  }
  if (form.purpose === null) {
    problems.push("PURPOSE_MISSING");
  }
  if (rules.isPhotoRequired && !form.hasPhoto) {
    problems.push("PHOTO_REQUIRED");
  }
  if (rules.isIdRequired && form.idType === null) {
    problems.push("ID_REQUIRED");
  }
  return problems;
}

/** Minutes of the day from a `LocalTime` ("22:00" or "22:00:00"); `null` when unreadable. */
export function minutesOfLocalTime(localTime: string | null): number | null {
  const parts =
    localTime === null ? null : /^(\d{1,2}):(\d{2})/.exec(localTime);
  if (!parts) {
    return null;
  }
  const minutes = Number(parts[1]) * 60 + Number(parts[2]);
  return minutes >= 0 && minutes < MINUTES_PER_DAY ? minutes : null;
}

/**
 * Quiet hours run from `quietFrom` up to, not including, `quietTo`, and may
 * cross midnight (22:00 to 06:00). Equal or unreadable bounds mean none.
 */
export function isWithinQuietHours(
  minutesOfDay: number,
  quietFromMinutes: number | null,
  quietToMinutes: number | null,
): boolean {
  if (
    quietFromMinutes === null ||
    quietToMinutes === null ||
    quietFromMinutes === quietToMinutes
  ) {
    return false;
  }
  return quietFromMinutes < quietToMinutes
    ? minutesOfDay >= quietFromMinutes && minutesOfDay < quietToMinutes
    : minutesOfDay >= quietFromMinutes || minutesOfDay < quietToMinutes;
}

/**
 * How the form's button behaves (GRD-155, GRD-160):
 * `paused` — the estate paused visitors for the house, only the office can help;
 * `call` — no signal, the resident is asked by voice call;
 * `direct` — the estate lets guards admit walk-ins without asking, outside quiet hours;
 * `ask` — the request goes to the resident in the app.
 */
export type WalkInMode = "paused" | "call" | "direct" | "ask";

export function walkInMode(input: {
  isOnline: boolean;
  isAccessPaused: boolean;
  shouldAskResident: boolean;
  isQuietHours: boolean;
}): WalkInMode {
  if (input.isAccessPaused) {
    return "paused";
  }
  if (!input.isOnline) {
    return "call";
  }
  // Quiet hours always need the resident's answer.
  return input.shouldAskResident || input.isQuietHours ? "ask" : "direct";
}

/**
 * The digits to dial with no data: the bridge number, a pause, the phone's
 * bridge code and the unit's dial code, then `#` (platform section 9.9).
 */
export function offlineBridgeDialString(
  bridgeNumber: string,
  bridgeDeviceCode: string,
  unitDialCode: string,
): string {
  return `${bridgeNumber},${bridgeDeviceCode}${unitDialCode}#`;
}

/** The server instants of a request, epoch milliseconds of the trusted clock. */
export interface WalkInTimes {
  requestedAtMilliseconds: number;
  callAtMilliseconds: number;
  householdAtMilliseconds: number;
  expiresAtMilliseconds: number;
}

/** The ladder when the platform's instants are not known: its documented offsets. */
export function defaultWalkInTimes(
  requestedAtMilliseconds: number,
): WalkInTimes {
  return {
    requestedAtMilliseconds,
    callAtMilliseconds:
      requestedAtMilliseconds +
      WALK_IN_CALL_AFTER_SECONDS * MILLISECONDS_PER_SECOND,
    householdAtMilliseconds:
      requestedAtMilliseconds +
      WALK_IN_HOUSEHOLD_AFTER_SECONDS * MILLISECONDS_PER_SECOND,
    expiresAtMilliseconds:
      requestedAtMilliseconds +
      WALK_IN_EXPIRES_AFTER_SECONDS * MILLISECONDS_PER_SECOND,
  };
}

/** 0 = app notification, 1 = automated call, 2 = household. */
export type WalkInStage = 0 | 1 | 2;

export interface WalkInCountdown {
  stage: WalkInStage;
  /** Whole seconds to the next instant; never below 0. */
  secondsLeft: number;
  /** The length of the current step, for the ring's fraction. */
  totalSeconds: number;
  /** Past `expiresAt`. */
  hasExpired: boolean;
  /** Past `expiresAt` + 3 s: the phone assumes nobody answered. */
  shouldAssumeNoAnswer: boolean;
}

function wholeSeconds(milliseconds: number): number {
  return Math.max(0, Math.ceil(milliseconds / MILLISECONDS_PER_SECOND));
}

/** The ring of 84: counts to `callAt`, then `householdAt`, then `expiresAt`. */
export function walkInCountdown(
  times: WalkInTimes,
  nowMilliseconds: number,
): WalkInCountdown {
  const steps: readonly [number, number][] = [
    [times.requestedAtMilliseconds, times.callAtMilliseconds],
    [times.callAtMilliseconds, times.householdAtMilliseconds],
    [times.householdAtMilliseconds, times.expiresAtMilliseconds],
  ];
  const stage: WalkInStage =
    nowMilliseconds < times.callAtMilliseconds
      ? 0
      : nowMilliseconds < times.householdAtMilliseconds
        ? 1
        : 2;
  const [stepStart, stepEnd] = steps[stage] as [number, number];
  return {
    stage,
    secondsLeft: wholeSeconds(stepEnd - nowMilliseconds),
    totalSeconds: Math.max(1, wholeSeconds(stepEnd - stepStart)),
    hasExpired: nowMilliseconds >= times.expiresAtMilliseconds,
    shouldAssumeNoAnswer:
      nowMilliseconds >=
      times.expiresAtMilliseconds + WALK_IN_EXPIRY_GRACE_MILLISECONDS,
  };
}

/** The stage the server's status names; `null` when the instants decide. */
export function stageOfStatus(status: WalkInServerStatus): WalkInStage | null {
  switch (status) {
    case "CALLING":
      return 1;
    case "ESCALATED":
      return 2;
    default:
      return null;
  }
}

/** "0:00", "1:30", "2:30": when each rung of the ladder starts. */
export function ladderOffsetsSeconds(
  times: WalkInTimes,
): [number, number, number] {
  const offset = (instant: number) =>
    Math.max(
      0,
      Math.round(
        (instant - times.requestedAtMilliseconds) / MILLISECONDS_PER_SECOND,
      ),
    );
  return [
    0,
    offset(times.callAtMilliseconds),
    offset(times.householdAtMilliseconds),
  ];
}

export type WalkInPhase =
  /** State A of 84. */
  | "form"
  /** State B of 84: the resident has been asked. */
  | "waiting"
  /** The resident (or a household member) said yes: the Allow screen. */
  | "approved"
  /** 86: nobody answered; the guard decides what to try next. */
  | "noAnswer"
  /** 87 after a resident said no. */
  | "declined"
  /** 87 after the guard turned the visitor away. */
  | "turnedAway"
  /** The guard withdrew the request; back to the scanner. */
  | "cancelled"
  /** Checked in: 83. */
  | "admitted";

export interface WalkInState {
  phase: WalkInPhase;
  /** Server id of the request; `null` before it is sent and for an offline walk-in. */
  requestId: string | null;
  times: WalkInTimes | null;
  /** The stage the platform last named, when it did. */
  serverStage: WalkInStage | null;
  decidedByFirstName: string | null;
  decidedVia: "APP" | "IVR" | "MASKED_CALL" | null;
  /** Why the visitor did not get in, once that is known. */
  denyReason: WalkInDenyReason | null;
}

export const INITIAL_WALK_IN_STATE: WalkInState = {
  phase: "form",
  requestId: null,
  times: null,
  serverStage: null,
  decidedByFirstName: null,
  decidedVia: null,
  denyReason: null,
};

export type WalkInAction =
  /** `POST /guard/walk-ins` answered. */
  | { type: "REQUEST_SENT"; requestId: string; times: WalkInTimes }
  /** `walkin.updated` or the poll. */
  | {
      type: "SERVER_STATUS";
      status: WalkInServerStatus;
      decidedByFirstName?: string | null;
      decidedVia?: "APP" | "IVR" | "MASKED_CALL" | null;
      times?: WalkInTimes;
    }
  /** The clock moved on. */
  | { type: "TICK"; nowMilliseconds: number }
  /** The guard recorded how a voice call ended. */
  | { type: "CALL_OUTCOME"; outcome: WalkInCallOutcome }
  /** "Not answering? Try someone else". */
  | { type: "TRY_SOMEONE_ELSE" }
  /** "Ask the visitor to wait" with the request still open. */
  | { type: "KEEP_WAITING"; nowMilliseconds: number }
  /** "Turn visitor away". */
  | { type: "TURNED_AWAY"; reason?: WalkInDenyReason }
  /** "Cancel request". */
  | { type: "CANCELLED" }
  /** "Check in" committed. */
  | { type: "ADMITTED" }
  /** A new visitor. */
  | { type: "RESET" };

const FINAL_PHASES: readonly WalkInPhase[] = [
  "declined",
  "turnedAway",
  "cancelled",
  "admitted",
];

/** A request the platform has already decided is not decided again by the phone. */
function isDecided(state: WalkInState): boolean {
  return FINAL_PHASES.includes(state.phase) || state.phase === "approved";
}

export function walkInReducer(
  state: WalkInState,
  action: WalkInAction,
): WalkInState {
  switch (action.type) {
    case "RESET":
      return INITIAL_WALK_IN_STATE;

    case "REQUEST_SENT":
      return {
        ...INITIAL_WALK_IN_STATE,
        phase: "waiting",
        requestId: action.requestId,
        times: action.times,
      };

    case "SERVER_STATUS": {
      if (FINAL_PHASES.includes(state.phase)) {
        return state;
      }
      const decided = {
        decidedByFirstName:
          action.decidedByFirstName ?? state.decidedByFirstName,
        decidedVia: action.decidedVia ?? state.decidedVia,
      };
      const times = action.times ?? state.times;
      switch (action.status) {
        case "APPROVED":
          return {
            ...state,
            ...decided,
            times,
            phase: "approved",
            denyReason: null,
          };
        case "DECLINED":
          return {
            ...state,
            ...decided,
            times,
            phase: "declined",
            denyReason: "RESIDENT_DECLINED",
          };
        case "NO_ANSWER":
          // An approval already on screen is not undone by a late expiry.
          return state.phase === "approved"
            ? state
            : { ...state, times, phase: "noAnswer", denyReason: "NO_ANSWER" };
        case "TURNED_AWAY":
          return {
            ...state,
            times,
            phase: "turnedAway",
            denyReason: state.denyReason ?? "NO_ANSWER",
          };
        case "CANCELLED":
          return { ...state, times, phase: "cancelled" };
        case "PENDING":
        case "CALLING":
        case "ESCALATED":
          return state.phase === "waiting"
            ? { ...state, times, serverStage: stageOfStatus(action.status) }
            : state;
      }
      return state;
    }

    case "TICK":
      if (
        state.phase === "waiting" &&
        state.times !== null &&
        walkInCountdown(state.times, action.nowMilliseconds)
          .shouldAssumeNoAnswer
      ) {
        return { ...state, phase: "noAnswer", denyReason: "NO_ANSWER" };
      }
      return state;

    case "CALL_OUTCOME":
      if (isDecided(state)) {
        return state;
      }
      switch (action.outcome) {
        case "APPROVED":
          return {
            ...state,
            phase: "approved",
            decidedVia: "MASKED_CALL",
            denyReason: null,
          };
        case "NO_ANSWER":
          return { ...state, phase: "noAnswer", denyReason: "NO_ANSWER" };
        case "RESIDENT_SAID_NO":
          return {
            ...state,
            phase: "declined",
            decidedVia: "MASKED_CALL",
            denyReason: "RESIDENT_DECLINED",
          };
      }
      return state;

    case "TRY_SOMEONE_ELSE":
      return state.phase === "waiting"
        ? { ...state, phase: "noAnswer", denyReason: "NO_ANSWER" }
        : state;

    case "KEEP_WAITING":
      // Only a request that is still open can be waited on; an expired one
      // needs a new request, which arrives as `REQUEST_SENT`.
      return state.phase === "noAnswer" &&
        state.times !== null &&
        action.nowMilliseconds < state.times.expiresAtMilliseconds
        ? { ...state, phase: "waiting", denyReason: null }
        : state;

    case "TURNED_AWAY":
      if (FINAL_PHASES.includes(state.phase)) {
        return state;
      }
      return {
        ...state,
        phase: state.phase === "declined" ? "declined" : "turnedAway",
        denyReason: action.reason ?? state.denyReason ?? "NO_ANSWER",
      };

    case "CANCELLED":
      return state.phase === "waiting" || state.phase === "noAnswer"
        ? { ...state, phase: "cancelled" }
        : state;

    case "ADMITTED":
      return state.phase === "approved"
        ? { ...state, phase: "admitted" }
        : state;
  }
}

/** The envelope `denyReason` of a `WALK_IN_TURNED_AWAY` event for a call outcome. */
export function denyReasonForCallOutcome(
  outcome: Exclude<WalkInCallOutcome, "APPROVED">,
): WalkInDenyReason {
  return outcome === "RESIDENT_SAID_NO" ? "RESIDENT_DECLINED" : "NO_ANSWER";
}

/** Whether a request can still be answered at `nowMilliseconds`. */
export function isRequestOpen(
  status: WalkInServerStatus,
  expiresAtMilliseconds: number,
  nowMilliseconds: number,
): boolean {
  return (
    (status === "PENDING" || status === "CALLING" || status === "ESCALATED") &&
    nowMilliseconds < expiresAtMilliseconds
  );
}
