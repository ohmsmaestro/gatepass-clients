import type { DenyReason, Verdict } from "../../domain/verifier/verifier";
import {
  type VisitCategory,
  overstaySeconds,
} from "../../domain/visits/visitRules";
import type { DatabaseTransaction } from "../db/database";
import {
  addPassEntry,
  addToShiftCounter,
  insertGateEvent,
  insertLocalVisit,
  insertShiftLog,
  markEventGuestsArrived,
  markVisitLeft,
  nextDeviceSequence,
} from "./gateWrites";

/**
 * One gate action = one transaction: the outbox row, the visit, the
 * counters and the shift-log row commit together or not at all
 * (SYSTEM_DESIGN sections 6.3 and 8.1). The functions take everything they
 * need as parameters (ids, times, who is on shift), so they hold no React
 * Native imports and run under Node.
 */
export interface GateActor {
  guardId: string;
  shiftId: string | null;
  gateId: string | null;
  /** Trusted now, epoch milliseconds. */
  trustedNowMilliseconds: number;
  /** The phone's own wall clock, epoch milliseconds. */
  deviceNowMilliseconds: number;
  /** No signal when the action happened. */
  wasOffline: boolean;
}

/** How the verdict behind an action was reached; travels in the payload. */
export interface VerificationTrace {
  entryMethod: "QR" | "CODE" | "WALK_IN";
  verdict: Verdict;
  path: number[];
  verifiedMode: "OFFLINE" | "ONLINE";
  verifyMilliseconds: number;
  tokenVersion: number | null;
  tokenKeyId: string | null;
  watchlist: { entryId: string; matchedOn: "NAME" | "PHONE" | "PLATE" } | null;
}

function isoTime(milliseconds: number): string {
  return new Date(milliseconds).toISOString();
}

export interface CheckInInput {
  eventId: string;
  /** The phone's id for the visit; the platform may answer with its own. */
  visitId: string;
  trace: VerificationTrace;
  passId: string | null;
  /** A single-entry pass lets one visit in, ever. */
  isSingleEntry: boolean;
  category: VisitCategory;
  visitorName: string;
  company: string | null;
  unitId: string;
  unitLabel: string;
  partySize: number;
  plate: string | null;
  isIdHeld: boolean;
  allowedUntilMilliseconds: number;
  /** Guest-list events: the list positions ticked. */
  eventGuestPositions: number[];
  /** "Check-in · Kemi Bello" (94). */
  label: string;
  /** "Checked in · Kemi Bello" and "Guest pass · House 12" (96). */
  logTitle: string;
  logDetail: string | null;
  /** `media:<id>` of the photo taken at the gate; it uploads after the event. */
  photoRef?: string | null;
  /** The queue row of that photo, bound to this event in the same commit. */
  photoMediaId?: string | null;
  /** The kind of ID a walk-in visitor showed. */
  idType?: string | null;
  /**
   * A walk-in decided by voice call with no signal (platform section 9.9):
   * the platform creates the request and the visit from this.
   */
  walkIn?: OfflineWalkIn | null;
  /** The request an online walk-in was approved on. */
  walkInRequestId?: string | null;
}

/** `payload.walkIn` of a `CHECK_IN` queued offline. */
export interface OfflineWalkIn {
  unitId: string;
  visitorName: string;
  purpose: string;
  idType: string | null;
}

export type CheckInResult =
  | { status: "checkedIn"; visitId: string; checkedInAtMilliseconds: number }
  /** A second tap, or the same single-entry pass shown again. */
  | { status: "alreadyCheckedIn" };

export async function recordCheckIn(
  transaction: DatabaseTransaction,
  actor: GateActor,
  input: CheckInInput,
): Promise<CheckInResult> {
  if (input.passId !== null && input.isSingleEntry) {
    const visitRows = await transaction.query<{ id: string }>(
      "SELECT id FROM visits_inside WHERE pass_id = ? LIMIT 1",
      [input.passId],
    );
    if (visitRows.length > 0) {
      return { status: "alreadyCheckedIn" };
    }
  }
  const payload: Record<string, unknown> = {
    trustedTime: isoTime(actor.trustedNowMilliseconds),
    entryMethod: input.trace.entryMethod,
    tokenVersion: input.trace.tokenVersion,
    tokenKid: input.trace.tokenKeyId,
    verdict: input.trace.verdict,
    path: input.trace.path,
    verifiedMode: input.trace.verifiedMode,
    verifyMs: Math.round(input.trace.verifyMilliseconds),
    category: input.category,
    visitorName: input.visitorName,
    unitId: input.unitId,
    partySize: input.partySize,
    plate: input.plate,
    company: input.company,
    idHeld: input.isIdHeld,
    allowedUntil: isoTime(input.allowedUntilMilliseconds),
    watchlist: input.trace.watchlist,
  };
  if (input.eventGuestPositions.length > 0) {
    payload.eventGuestIdx = input.eventGuestPositions;
  }
  if (input.photoRef) {
    payload.photoRef = input.photoRef;
  }
  if (input.idType) {
    payload.idType = input.idType;
  }
  if (input.walkIn) {
    payload.walkIn = {
      unitId: input.walkIn.unitId,
      visitorName: input.walkIn.visitorName,
      purpose: input.walkIn.purpose,
      ...(input.walkIn.idType === null ? {} : { idType: input.walkIn.idType }),
      decidedVia: "MASKED_CALL",
      callOutcome: "APPROVED",
    };
  }
  const isWalkIn = input.category === "WALK_IN";

  await insertGateEvent(transaction, {
    eventId: input.eventId,
    deviceSequence: await nextDeviceSequence(transaction),
    type: "CHECK_IN",
    guardId: actor.guardId,
    shiftId: actor.shiftId,
    passId: input.passId,
    visitId: input.visitId,
    denyReason: null,
    codeEntered: null,
    deviceTime: isoTime(actor.deviceNowMilliseconds),
    wasOffline: actor.wasOffline,
    payload,
    label: input.label,
    partySize: input.partySize,
  });
  await insertLocalVisit(transaction, {
    id: input.visitId,
    passId: input.passId,
    category: input.category,
    visitorName: input.visitorName,
    company: input.company,
    unitId: input.unitId,
    unitLabel: input.unitLabel,
    partySize: input.partySize,
    plate: input.plate,
    isIdHeld: input.isIdHeld,
    checkedInAtMilliseconds: actor.trustedNowMilliseconds,
    checkInGateId: actor.gateId,
    allowedUntilMilliseconds: input.allowedUntilMilliseconds,
  });
  if (input.passId !== null) {
    await addPassEntry(transaction, input.passId);
    await markEventGuestsArrived(
      transaction,
      input.passId,
      input.eventGuestPositions,
    );
  }
  if (input.photoMediaId) {
    await transaction.execute(
      "UPDATE media_files SET owner_kind = 'EVENT', owner_id = ? WHERE id = ?",
      [input.eventId, input.photoMediaId],
    );
  }
  if (input.walkInRequestId) {
    await transaction.execute(
      "UPDATE visits_inside SET walk_in_request_id = ? WHERE id = ?",
      [input.walkInRequestId, input.visitId],
    );
  }
  if (input.walkIn) {
    // What the person came for, for 88 and 89 before the platform says it.
    await transaction.execute(
      "UPDATE visits_inside SET walk_in_purpose = ? WHERE id = ?",
      [input.walkIn.purpose, input.visitId],
    );
  }
  await addToShiftCounter(transaction, "entries");
  if (isWalkIn) {
    await addToShiftCounter(transaction, "walk_ins");
  }
  await insertShiftLog(transaction, {
    eventId: input.eventId,
    atMilliseconds: actor.trustedNowMilliseconds,
    kind: isWalkIn ? "WALK_IN_APPROVED" : "CHECKED_IN",
    filter: "IN",
    title: input.logTitle,
    detail: input.logDetail,
    guardId: actor.guardId,
    visitId: input.visitId,
    passId: input.passId,
  });
  return {
    status: "checkedIn",
    visitId: input.visitId,
    checkedInAtMilliseconds: actor.trustedNowMilliseconds,
  };
}

export interface CheckOutInput {
  eventId: string;
  visitId: string;
  isIdReturned: boolean;
  isVehicleChecked: boolean;
  /** The one-tap "Out" of the on-site list. */
  isQuick: boolean;
  label: string;
  logTitle: string;
  /** Built from the time on site, which this function measures. */
  logDetail: (minutesOnSite: number) => string | null;
}

export type CheckOutResult =
  | { status: "checkedOut"; checkedOutAtMilliseconds: number }
  /** The visit is not on this phone, or already left. */
  | { status: "notInside" };

export async function recordCheckOut(
  transaction: DatabaseTransaction,
  actor: GateActor,
  input: CheckOutInput,
): Promise<CheckOutResult> {
  const visitRows = await transaction.query<{
    pass_id: string | null;
    checked_in_at: number;
    allowed_until: number | null;
    status: string;
  }>(
    `SELECT pass_id, checked_in_at, allowed_until, status
     FROM visits_inside WHERE id = ?`,
    [input.visitId],
  );
  const visit = visitRows[0];
  if (visit === undefined || visit.status !== "INSIDE") {
    return { status: "notInside" };
  }
  const timeOnSiteSeconds = Math.max(
    0,
    Math.floor((actor.trustedNowMilliseconds - visit.checked_in_at) / 1000),
  );
  await insertGateEvent(transaction, {
    eventId: input.eventId,
    deviceSequence: await nextDeviceSequence(transaction),
    type: "CHECK_OUT",
    guardId: actor.guardId,
    shiftId: actor.shiftId,
    passId: visit.pass_id,
    visitId: input.visitId,
    denyReason: null,
    codeEntered: null,
    deviceTime: isoTime(actor.deviceNowMilliseconds),
    wasOffline: actor.wasOffline,
    payload: {
      trustedTime: isoTime(actor.trustedNowMilliseconds),
      idReturned: input.isIdReturned,
      vehicleChecked: input.isVehicleChecked,
      timeOnSiteS: timeOnSiteSeconds,
      overstayedS: overstaySeconds(
        visit.allowed_until,
        actor.trustedNowMilliseconds,
      ),
      quick: input.isQuick,
    },
    label: input.label,
    partySize: 0,
  });
  await markVisitLeft(transaction, input.visitId, actor.trustedNowMilliseconds);
  await addToShiftCounter(transaction, "exits");
  await insertShiftLog(transaction, {
    eventId: input.eventId,
    atMilliseconds: actor.trustedNowMilliseconds,
    kind: "CHECKED_OUT",
    filter: "OUT",
    title: input.logTitle,
    detail: input.logDetail(Math.floor(timeOnSiteSeconds / 60)),
    guardId: actor.guardId,
    visitId: input.visitId,
    passId: visit.pass_id,
  });
  return {
    status: "checkedOut",
    checkedOutAtMilliseconds: actor.trustedNowMilliseconds,
  };
}

export interface DenialInput {
  eventId: string;
  trace: VerificationTrace;
  denyReason: DenyReason;
  passId: string | null;
  /** The digits typed, for a typed code the phone does not know. */
  codeEntered: string | null;
  label: string;
  logTitle: string;
  logDetail: string | null;
}

export async function recordDenial(
  transaction: DatabaseTransaction,
  actor: GateActor,
  input: DenialInput,
): Promise<{ loggedAtMilliseconds: number }> {
  await insertGateEvent(transaction, {
    eventId: input.eventId,
    deviceSequence: await nextDeviceSequence(transaction),
    type: "DENIED",
    guardId: actor.guardId,
    shiftId: actor.shiftId,
    passId: input.passId,
    visitId: null,
    denyReason: input.denyReason,
    codeEntered: input.codeEntered,
    deviceTime: isoTime(actor.deviceNowMilliseconds),
    wasOffline: actor.wasOffline,
    payload: {
      trustedTime: isoTime(actor.trustedNowMilliseconds),
      verdict: input.trace.verdict,
      path: input.trace.path,
      entryMethod: input.trace.entryMethod,
      watchlist: input.trace.watchlist,
    },
    label: input.label,
    partySize: 0,
  });
  await addToShiftCounter(transaction, "denied");
  await insertShiftLog(transaction, {
    eventId: input.eventId,
    atMilliseconds: actor.trustedNowMilliseconds,
    kind: "DENIED",
    filter: "DENIED",
    title: input.logTitle,
    detail: input.logDetail,
    guardId: actor.guardId,
    visitId: null,
    passId: input.passId,
  });
  return { loggedAtMilliseconds: actor.trustedNowMilliseconds };
}

export interface WalkInTurnAwayInput {
  eventId: string;
  denyReason:
    | "RESIDENT_DECLINED"
    | "NO_ANSWER"
    | "REFUSED_ID"
    | "WATCHLIST_STOP"
    | "OTHER";
  /** The platform's request, when it knows about the walk-in. */
  walkInRequestId: string | null;
  /** The walk-in itself, when the resident was asked by voice call offline. */
  walkIn:
    (OfflineWalkIn & { callOutcome: "NO_ANSWER" | "RESIDENT_SAID_NO" }) | null;
  /** The visitor's photo, bound to this event so it uploads after it. */
  photoMediaId: string | null;
  watchlist: VerificationTrace["watchlist"];
  /** "Walk-in · Tolu Adeyemi" (94). */
  label: string;
  /** "Turned away · Tolu Adeyemi" and "House 12 declined · walk-in" (96). */
  logTitle: string;
  logDetail: string | null;
}

/**
 * `WALK_IN_TURNED_AWAY`: a visitor without a pass who was not let in. With a
 * request on the platform the event names it; offline it carries the
 * walk-in, from which the platform creates the request.
 */
export async function recordWalkInTurnedAway(
  transaction: DatabaseTransaction,
  actor: GateActor,
  input: WalkInTurnAwayInput,
): Promise<{ loggedAtMilliseconds: number }> {
  const payload: Record<string, unknown> = {
    trustedTime: isoTime(actor.trustedNowMilliseconds),
  };
  if (input.walkInRequestId !== null) {
    payload.walkInRequestId = input.walkInRequestId;
  } else if (input.walkIn !== null) {
    payload.walkIn = {
      unitId: input.walkIn.unitId,
      visitorName: input.walkIn.visitorName,
      purpose: input.walkIn.purpose,
      ...(input.walkIn.idType === null ? {} : { idType: input.walkIn.idType }),
      callOutcome: input.walkIn.callOutcome,
    };
  }
  if (input.watchlist !== null) {
    payload.watchlist = input.watchlist;
  }
  await insertGateEvent(transaction, {
    eventId: input.eventId,
    deviceSequence: await nextDeviceSequence(transaction),
    type: "WALK_IN_TURNED_AWAY",
    guardId: actor.guardId,
    shiftId: actor.shiftId,
    passId: null,
    visitId: null,
    denyReason: input.denyReason,
    codeEntered: null,
    deviceTime: isoTime(actor.deviceNowMilliseconds),
    wasOffline: actor.wasOffline,
    payload,
    label: input.label,
    partySize: 0,
  });
  if (input.photoMediaId !== null) {
    await transaction.execute(
      "UPDATE media_files SET owner_kind = 'EVENT', owner_id = ? WHERE id = ?",
      [input.eventId, input.photoMediaId],
    );
  }
  await addToShiftCounter(transaction, "denied");
  await insertShiftLog(transaction, {
    eventId: input.eventId,
    atMilliseconds: actor.trustedNowMilliseconds,
    kind: "TURNED_AWAY",
    filter: "DENIED",
    title: input.logTitle,
    detail: input.logDetail,
    guardId: actor.guardId,
    visitId: null,
    passId: null,
  });
  return { loggedAtMilliseconds: actor.trustedNowMilliseconds };
}

export interface ShiftTotals {
  entries: number;
  exits: number;
  denied: number;
  walkIns: number;
  incidents: number;
}

export interface ShiftEndInput {
  eventId: string;
  /**
   * `FORCED_SIGN_OUT`: the platform signed the guard out (`guard.signed_out`
   * after a PIN reset or a removal) and the phone closed the shift.
   */
  reason: "HANDOVER" | "NEXT_GUARD_SIGNED_IN" | "FORCED_SIGN_OUT";
  /**
   * The handover of a guard who signed in offline and so has no guard token
   * for `POST /guard/shift/handover`: it travels in the device-signed event.
   */
  handover?: { note: string | null; nextGuardId: string | null } | null;
  label: string;
  logTitle: string;
  logDetail: string | null;
}

/** `SHIFT_ENDED` with the shift's totals, read in the same transaction. */
export async function recordShiftEnd(
  transaction: DatabaseTransaction,
  actor: GateActor,
  input: ShiftEndInput,
): Promise<ShiftTotals> {
  const counterRows = await transaction.query<{
    entries: number;
    exits: number;
    denied: number;
    incidents: number;
    walk_ins: number;
  }>(
    `SELECT entries, exits, denied, incidents, walk_ins
     FROM guard_session WHERE slot = 1 AND guard_id = ?`,
    [actor.guardId],
  );
  const counters = counterRows[0];
  const totals: ShiftTotals = {
    entries: counters?.entries ?? 0,
    exits: counters?.exits ?? 0,
    denied: counters?.denied ?? 0,
    walkIns: counters?.walk_ins ?? 0,
    incidents: counters?.incidents ?? 0,
  };
  await insertGateEvent(transaction, {
    eventId: input.eventId,
    deviceSequence: await nextDeviceSequence(transaction),
    type: "SHIFT_ENDED",
    guardId: actor.guardId,
    shiftId: actor.shiftId,
    passId: null,
    visitId: null,
    denyReason: null,
    codeEntered: null,
    deviceTime: isoTime(actor.deviceNowMilliseconds),
    wasOffline: actor.wasOffline,
    payload: {
      trustedTime: isoTime(actor.trustedNowMilliseconds),
      totals,
      reason: input.reason,
      ...(input.handover
        ? {
            handover: {
              ...(input.handover.note === null
                ? {}
                : { note: input.handover.note }),
              ...(input.handover.nextGuardId === null
                ? {}
                : { nextGuardId: input.handover.nextGuardId }),
            },
          }
        : {}),
    },
    label: input.label,
    partySize: 0,
  });
  await insertShiftLog(transaction, {
    eventId: input.eventId,
    atMilliseconds: actor.trustedNowMilliseconds,
    kind: "SHIFT_ENDED",
    filter: null,
    title: input.logTitle,
    detail: input.logDetail,
    guardId: actor.guardId,
    visitId: null,
    passId: null,
  });
  return totals;
}

export interface ShiftStartInput {
  eventId: string;
  isRostered: boolean;
  rosterShiftId: string | null;
  isSignedInOffline: boolean;
  label: string;
  logTitle: string;
  logDetail: string | null;
}

export async function recordShiftStart(
  transaction: DatabaseTransaction,
  actor: GateActor,
  input: ShiftStartInput,
): Promise<void> {
  await insertGateEvent(transaction, {
    eventId: input.eventId,
    deviceSequence: await nextDeviceSequence(transaction),
    type: "SHIFT_STARTED",
    guardId: actor.guardId,
    shiftId: actor.shiftId,
    passId: null,
    visitId: null,
    denyReason: null,
    codeEntered: null,
    deviceTime: isoTime(actor.deviceNowMilliseconds),
    wasOffline: actor.wasOffline,
    payload: {
      trustedTime: isoTime(actor.trustedNowMilliseconds),
      rostered: input.isRostered,
      rosterShiftId: input.rosterShiftId,
      signedInOffline: input.isSignedInOffline,
    },
    label: input.label,
    partySize: 0,
  });
  await insertShiftLog(transaction, {
    eventId: input.eventId,
    atMilliseconds: actor.trustedNowMilliseconds,
    kind: "SHIFT_STARTED",
    filter: null,
    title: input.logTitle,
    detail: input.logDetail,
    guardId: actor.guardId,
    visitId: null,
    passId: null,
  });
}
