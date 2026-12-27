import { type Schema, AppError } from "@gatepass/api-client";
import {
  guardApi,
  hasGuardToken,
  isFileStoreFailure,
} from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import {
  type VerificationTrace,
  recordCheckIn,
  recordWalkInTurnedAway,
} from "../../data/repositories/gateActions";
import {
  type StoredWalkIn,
  type UnitHousehold,
  pruneWalkIns,
  saveWalkIn,
  setWalkInStatus,
} from "../../data/repositories/gateDesk";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import {
  addToShiftCounter,
  insertShiftLog,
} from "../../data/repositories/gateWrites";
import { gateCache } from "../../data/repositories/gateCacheRepository";
import { outboxRepository } from "../../data/repositories/outboxRepository";
import { computeAllowedUntil } from "../../domain/visits/visitRules";
import {
  type WalkInCallOutcome,
  type WalkInDenyReason,
  type WalkInIdType,
  type WalkInPurpose,
  type WalkInServerStatus,
  defaultWalkInTimes,
  denyReasonForCallOutcome,
} from "../../domain/walkin/walkInFlow";
import {
  type WatchlistMatch,
  matchWatchlist,
} from "../../domain/watchlist/watchlist";
import { copy } from "../../i18n/en";
import { trustedNow } from "../clock/trustedClock";
import {
  type CheckedInSummary,
  ESTATE_UTC_OFFSET_MINUTES,
  createGateId,
  currentGateActor,
} from "../gate/gateService";
import {
  attachCapture,
  photoReference,
  deleteUploadedFile,
  uploadMedia,
} from "../media/mediaService";
import { applySyncChange } from "../sync/applySyncChanges";
import { requestSyncAfterAction } from "../sync/syncEngine";

/**
 * The walk-in use cases behind 84–87 (SYSTEM_DESIGN section 10): keep the
 * form, ask the resident, follow the request, admit, turn away, cancel.
 *
 * Asking needs signal: the resident answers in real time. Without it the
 * guard calls through the voice bridge and records what was said; the
 * outcome is then a gate event that carries the walk-in (`payload.walkIn`),
 * from which the platform creates the request and the visit.
 */
export interface WalkInDraft {
  id: string;
  unit: UnitHousehold | null;
  visitorName: string;
  purpose: WalkInPurpose | null;
  idType: WalkInIdType | null;
  photoMediaId: string | null;
}

/** The first name the copy uses for "the resident" of a unit. */
export function hostFirstNameOf(unit: UnitHousehold | null): string | null {
  // `firstName` is the person's own first name ("Asking Adaeze to let
  // Chinedu in"); the name the list shows ("Adaeze O.") is `displayName`.
  return unit?.approvers[0]?.firstName.trim() || null;
}

/** A new id for a walk-in form; it is also the request's idempotency key. */
export function createWalkInId(): Promise<string> {
  return createGateId();
}

/** Keeps the form so it survives an app kill (GRD-155). */
export async function saveWalkInDraft(draft: WalkInDraft): Promise<void> {
  await getGateDatabase()?.transaction((transaction) =>
    saveWalkIn(transaction, {
      id: draft.id,
      unitId: draft.unit?.id ?? null,
      unitLabel: draft.unit?.label ?? null,
      hostFirstName: hostFirstNameOf(draft.unit),
      visitorName: draft.visitorName,
      purpose: draft.purpose,
      idType: draft.idType,
      photoMediaId: draft.photoMediaId,
      status: "DRAFT",
      nowMilliseconds: trustedNow(),
    }),
  );
}

/** The form was left: the draft goes, the photo is purged on schedule. */
export async function discardWalkIn(walkInId: string): Promise<void> {
  await getGateDatabase()?.transaction((transaction) =>
    transaction.execute("DELETE FROM walk_in_requests WHERE id = ?", [
      walkInId,
    ]),
  );
}

/** The visitor's name against the cached watchlist (section 8.3). */
export function checkWalkInWatchlist(
  visitorName: string,
): WatchlistMatch | null {
  return matchWatchlist(
    { name: visitorName },
    {
      byName: (normalisedName) =>
        gateCache.lookups.watchlistByName(normalisedName),
      byPlate: () => [],
    },
    trustedNow(),
  );
}

function timestampMilliseconds(
  timestamp: string | undefined | null,
): number | null {
  const milliseconds = timestamp ? Date.parse(timestamp) : Number.NaN;
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

/** Stores what the platform says about a request, whoever asked. */
export async function applyServerWalkIn(
  serverWalkIn: Partial<Schema<"GuardWalkInRequest">> & { id: string },
  localId?: string,
): Promise<void> {
  const gateDatabase = getGateDatabase();
  const stored = gateDesk.walkIn(localId ?? serverWalkIn.id);
  if (gateDatabase === null || stored === null) {
    return;
  }
  const status = serverWalkIn.status ?? (stored.status as WalkInServerStatus);
  const isFinalLocally =
    stored.status === "TURNED_AWAY" || stored.status === "CANCELLED";
  await gateDatabase.transaction(async (transaction) => {
    await saveWalkIn(transaction, {
      id: stored.id,
      serverId: serverWalkIn.id,
      unitId: stored.unitId,
      unitLabel: stored.unitLabel,
      hostFirstName: stored.hostFirstName,
      visitorName: stored.visitorName,
      purpose: stored.purpose,
      idType: stored.idType,
      photoMediaId: stored.photoMediaId,
      // What the guard already decided here is not undone by a late answer.
      status: isFinalLocally ? stored.status : status,
      requestedAtMilliseconds: timestampMilliseconds(serverWalkIn.requestedAt),
      callAtMilliseconds: timestampMilliseconds(serverWalkIn.callAt),
      householdAtMilliseconds: timestampMilliseconds(serverWalkIn.householdAt),
      expiresAtMilliseconds: timestampMilliseconds(serverWalkIn.expiresAt),
      isOffline: stored.isOffline,
      nowMilliseconds: trustedNow(),
    });
    if (!isFinalLocally) {
      await setWalkInStatus(transaction, stored.id, {
        status,
        decidedByFirstName: serverWalkIn.decidedByFirstName ?? null,
        decidedVia: serverWalkIn.decidedVia ?? null,
        denyReason:
          status === "DECLINED"
            ? "RESIDENT_DECLINED"
            : status === "NO_ANSWER"
              ? "NO_ANSWER"
              : null,
        nowMilliseconds: trustedNow(),
      });
    }
  });
}

export type SendWalkInOutcome =
  | { kind: "sent"; walkIn: StoredWalkIn }
  | { kind: "offline" }
  /** `WALKIN_PHOTO_REQUIRED`, `WALKIN_ID_REQUIRED`, `ACCESS_PAUSED`, … */
  /** The platform answered but the photo would not upload: not "no signal". */
  | { kind: "photoFailed" }
  | { kind: "refused"; code: string; message: string };

/**
 * "Ask the resident" / "Let in and tell the resident": uploads the photo,
 * then `POST /guard/walk-ins` with the form's id as the idempotency key, so
 * pressing again after a dropped answer never asks twice.
 */
export async function sendWalkInRequest(
  walkInId: string,
): Promise<SendWalkInOutcome> {
  const gateDatabase = getGateDatabase();
  const stored = gateDesk.walkIn(walkInId);
  if (
    gateDatabase === null ||
    stored === null ||
    stored.unitId === null ||
    stored.purpose === null
  ) {
    return {
      kind: "refused",
      code: "VALIDATION_FAILED",
      message: copy.walkIn.sendFailed,
    };
  }
  if (!hasGuardToken()) {
    return { kind: "offline" };
  }
  try {
    let photoFileId: string | null = null;
    if (stored.photoMediaId !== null) {
      await attachCapture(stored.photoMediaId, "WALK_IN", stored.id);
      // The form shows the picture again if the request is refused.
      photoFileId = await uploadMedia(stored.photoMediaId, {
        keepLocalFile: true,
      });
    }
    const requestedAt = trustedNow();
    const serverWalkIn = await guardApi.createWalkIn(stored.id, {
      unitId: stored.unitId,
      visitorName: stored.visitorName.trim(),
      purpose: stored.purpose,
      ...(photoFileId === null ? {} : { photoFileId }),
      ...(stored.idType === null ? {} : { idType: stored.idType }),
    });
    const fallbackTimes = defaultWalkInTimes(requestedAt);
    await applyServerWalkIn(
      {
        ...serverWalkIn,
        requestedAt:
          serverWalkIn.requestedAt ??
          new Date(fallbackTimes.requestedAtMilliseconds).toISOString(),
      },
      stored.id,
    );
    if (stored.photoMediaId !== null) {
      await deleteUploadedFile(stored.photoMediaId);
    }
    const sent = gateDesk.walkIn(stored.id);
    return sent === null
      ? { kind: "refused", code: "UNKNOWN", message: copy.walkIn.sendFailed }
      : { kind: "sent", walkIn: sent };
  } catch (thrownValue) {
    if (isFileStoreFailure(thrownValue)) {
      return { kind: "photoFailed" };
    }
    if (thrownValue instanceof AppError && !thrownValue.isNetworkError) {
      return {
        kind: "refused",
        code: thrownValue.code,
        message: thrownValue.message,
      };
    }
    return { kind: "offline" };
  }
}

/** The poll behind the waiting screen, and the re-poll after a reconnect. */
export async function refreshWalkIn(walkInId: string): Promise<void> {
  const stored = gateDesk.walkIn(walkInId);
  if (stored === null || stored.serverId === null || !hasGuardToken()) {
    return;
  }
  try {
    await applyServerWalkIn(
      await guardApi.getWalkIn(stored.serverId),
      stored.id,
    );
  } catch {
    // The next poll, or `walkin.updated`, brings the answer.
  }
}

export function refreshOpenWalkIns(): void {
  for (const openWalkIn of gateDesk.openWalkIns()) {
    void refreshWalkIn(openWalkIn.id);
  }
}

/** The guard chose to wait on, or to call: the offline flag follows. */
export async function markWalkInOffline(walkInId: string): Promise<void> {
  const stored = gateDesk.walkIn(walkInId);
  if (stored === null) {
    return;
  }
  await getGateDatabase()?.transaction((transaction) =>
    saveWalkIn(transaction, {
      ...stored,
      isOffline: true,
      nowMilliseconds: trustedNow(),
    }),
  );
}

function walkInTrace(
  isOnline: boolean,
  watchlistMatch: WatchlistMatch | null,
): VerificationTrace {
  return {
    entryMethod: "WALK_IN",
    verdict: "ALLOW",
    path: [],
    verifiedMode: isOnline ? "ONLINE" : "OFFLINE",
    verifyMilliseconds: 0,
    tokenVersion: null,
    tokenKeyId: null,
    watchlist:
      watchlistMatch === null
        ? null
        : {
            entryId: watchlistMatch.entry.id,
            matchedOn: watchlistMatch.matchedOn,
          },
  };
}

export type AdmitWalkInOutcome =
  { status: "checkedIn"; summary: CheckedInSummary } | { status: "failed" };

/**
 * "Check in" on the approved walk-in.
 *
 * With a request on the platform: `POST …/admit`; the visit it answers with
 * is stored like a synced one. When the answer does not arrive the call is
 * queued with the same key and the visit reaches the on-site list with the
 * next sync. Without a request (the resident said yes on a voice call with
 * no signal) the check-in is a gate event that carries the walk-in.
 */
export async function admitWalkIn(input: {
  walkInId: string;
  plate: string | null;
  /** A watchlist `WARN` the resident said to let in. */
  watchlistMatch: WatchlistMatch | null;
}): Promise<AdmitWalkInOutcome> {
  const gateDatabase = getGateDatabase();
  const actor = currentGateActor();
  const stored = gateDesk.walkIn(input.walkInId);
  if (
    gateDatabase === null ||
    actor === null ||
    stored === null ||
    stored.unitId === null ||
    stored.purpose === null
  ) {
    return { status: "failed" };
  }
  const rules = gateCache.rules();
  const unitId = stored.unitId;
  const purpose = stored.purpose;
  const unitLabel = stored.unitLabel ?? "";
  const visitorName = stored.visitorName.trim();
  const allowedUntilMilliseconds = computeAllowedUntil({
    category: "WALK_IN",
    checkedInAtMilliseconds: actor.trustedNowMilliseconds,
    passValidUntilMilliseconds: null,
    leaveByMinutes: null,
    deliveryLimitMinutes: rules.deliveryLimitMinutes,
    walkInLimitMinutes: rules.walkInLimitMinutes,
    utcOffsetMinutes: ESTATE_UTC_OFFSET_MINUTES,
  });
  const logTitle = copy.shiftLog.walkInApproved(visitorName);
  const logDetail = copy.shiftLog.walkInApprovedDetail(
    unitLabel,
    stored.decidedByFirstName ?? stored.hostFirstName,
  );
  const summary: CheckedInSummary = {
    category: "WALK_IN",
    visitorName,
    partySize: 1,
    hostName: stored.hostFirstName ?? "",
    unitLabel,
    plate: input.plate,
    isIdHeld: false,
    checkedInAtMilliseconds: actor.trustedNowMilliseconds,
    wasOffline: actor.wasOffline,
    deliveryLimitMinutes: rules.deliveryLimitMinutes,
    event: null,
    allowedUntilMilliseconds,
  };
  const eventId = await createGateId();

  try {
    if (stored.serverId === null) {
      const visitId = await createGateId();
      await gateDatabase.transaction(async (transaction) => {
        await recordCheckIn(transaction, actor, {
          eventId,
          visitId,
          trace: walkInTrace(false, input.watchlistMatch),
          passId: null,
          isSingleEntry: false,
          category: "WALK_IN",
          visitorName,
          company: null,
          unitId,
          unitLabel,
          partySize: 1,
          plate: input.plate,
          isIdHeld: false,
          allowedUntilMilliseconds,
          eventGuestPositions: [],
          label: copy.outbox.walkIn(visitorName),
          logTitle,
          logDetail,
          photoRef:
            stored.photoMediaId === null
              ? null
              : photoReference(stored.photoMediaId),
          photoMediaId: stored.photoMediaId,
          idType: stored.idType,
          walkIn: { unitId, visitorName, purpose, idType: stored.idType },
        });
        await transaction.execute("DELETE FROM walk_in_requests WHERE id = ?", [
          stored.id,
        ]);
      });
      requestSyncAfterAction();
      return { status: "checkedIn", summary };
    }

    const serverId = stored.serverId;
    let visit: Schema<"GuardVisit"> | null = null;
    try {
      visit = await guardApi.admitWalkIn(eventId, serverId, input.plate);
    } catch (thrownValue) {
      const isAlreadyDone =
        thrownValue instanceof AppError &&
        thrownValue.code === "INVALID_STATE_TRANSITION";
      if (
        !isAlreadyDone &&
        thrownValue instanceof AppError &&
        !thrownValue.isNetworkError &&
        thrownValue.status !== undefined &&
        thrownValue.status < 500
      ) {
        return { status: "failed" };
      }
    }
    const admittedVisit = visit;
    await gateDatabase.transaction(async (transaction) => {
      if (admittedVisit !== null) {
        await applySyncChange(transaction, {
          collection: "visitsInside",
          op: "UPSERT",
          record: admittedVisit,
        } as Schema<"GuardSyncChange">);
        // The form knows what the person came for even when the answer
        // does not say it (88 and 89: "Artisan · walk-in").
        await transaction.execute(
          `UPDATE visits_inside SET walk_in_purpose = ?
           WHERE id = ? AND walk_in_purpose IS NULL`,
          [purpose, admittedVisit.id],
        );
      } else {
        await outboxRepository.enqueueRequest(transaction, {
          id: eventId,
          method: "POST",
          path: "/guard/walk-ins/admit",
          body: {
            walkInRequestId: serverId,
            ...(input.plate === null ? {} : { plate: input.plate }),
          },
          dependsOn: [],
          label: copy.outbox.walkIn(visitorName),
          createdAt: new Date(actor.trustedNowMilliseconds).toISOString(),
        });
      }
      await addToShiftCounter(transaction, "entries");
      await addToShiftCounter(transaction, "walk_ins");
      await insertShiftLog(transaction, {
        eventId,
        atMilliseconds: actor.trustedNowMilliseconds,
        kind: "WALK_IN_APPROVED",
        filter: "IN",
        title: logTitle,
        detail: logDetail,
        guardId: actor.guardId,
        visitId: admittedVisit?.id ?? null,
        passId: null,
      });
      await transaction.execute("DELETE FROM walk_in_requests WHERE id = ?", [
        stored.id,
      ]);
    });
    requestSyncAfterAction();
    return {
      status: "checkedIn",
      summary:
        admittedVisit === null
          ? summary
          : {
              ...summary,
              allowedUntilMilliseconds:
                Date.parse(admittedVisit.allowedUntil) ||
                allowedUntilMilliseconds,
            },
    };
  } catch {
    return { status: "failed" };
  }
}

/** What 87 · Visitor turned away shows; a plain value for the route. */
export interface TurnedAwaySummary {
  visitorName: string;
  unitLabel: string;
  hostName: string | null;
  denyReason: WalkInDenyReason;
  decidedAtMilliseconds: number;
  hasPhoto: boolean;
  /** Prefills 90 from "Report a problem". */
  purpose: WalkInPurpose | null;
}

/**
 * The visitor was not let in. With a request on the platform the queued
 * `POST …/turn-away` closes it; without one the `WALK_IN_TURNED_AWAY` event
 * carries the walk-in. Either way the "Denied" counter and the log row are
 * written in the same commit. Resolves `null` when nothing could be saved.
 */
export async function turnAwayWalkIn(input: {
  walkInId: string;
  reason: WalkInDenyReason;
  /** The outcome of a voice call the guard recorded, if there was one. */
  callOutcome?: Exclude<WalkInCallOutcome, "APPROVED">;
  watchlistMatch?: WatchlistMatch | null;
}): Promise<TurnedAwaySummary | null> {
  const gateDatabase = getGateDatabase();
  const actor = currentGateActor();
  const stored = gateDesk.walkIn(input.walkInId);
  if (gateDatabase === null || actor === null || stored === null) {
    return null;
  }
  const visitorName = stored.visitorName.trim();
  const unitLabel = stored.unitLabel ?? "";
  const summary: TurnedAwaySummary = {
    visitorName,
    unitLabel,
    hostName:
      stored.unitId === null
        ? stored.hostFirstName
        : (gateDesk.household(stored.unitId)?.residentsLabel ??
          stored.hostFirstName),
    denyReason: input.reason,
    decidedAtMilliseconds: actor.trustedNowMilliseconds,
    hasPhoto: stored.photoMediaId !== null,
    purpose: stored.purpose,
  };
  if (stored.status === "TURNED_AWAY") {
    // Already recorded: nothing is logged or counted twice.
    return summary;
  }
  const eventId = await createGateId();
  const logTitle = copy.shiftLog.turnedAway(visitorName);
  const logDetail = copy.shiftLog.walkInTurnedAwayDetail(
    unitLabel,
    input.reason,
  );
  const watchlist =
    input.watchlistMatch == null
      ? null
      : {
          entryId: input.watchlistMatch.entry.id,
          matchedOn: input.watchlistMatch.matchedOn,
        };
  try {
    await gateDatabase.transaction(async (transaction) => {
      // Always the event, online too. It closes the request on the platform
      // whatever its state (`POST …/turn-away` is refused while the home can
      // still answer, which left the request open and the turn-away
      // unrecorded), carries a watchlist match, and gives the platform's
      // log line this phone's id, so 96 shows the turn-away once.
      await recordWalkInTurnedAway(transaction, actor, {
        eventId,
        denyReason: input.reason,
        walkInRequestId: stored.serverId,
        walkIn:
          stored.serverId !== null ||
          stored.unitId === null ||
          stored.purpose === null
            ? null
            : {
                unitId: stored.unitId,
                visitorName,
                purpose: stored.purpose,
                idType: stored.idType,
                callOutcome:
                  input.callOutcome ??
                  (input.reason === "RESIDENT_DECLINED"
                    ? "RESIDENT_SAID_NO"
                    : "NO_ANSWER"),
              },
        photoMediaId: stored.photoMediaId,
        watchlist,
        label: copy.outbox.walkIn(visitorName),
        logTitle,
        logDetail,
      });
      await setWalkInStatus(transaction, stored.id, {
        status: "TURNED_AWAY",
        denyReason: input.reason,
        nowMilliseconds: actor.trustedNowMilliseconds,
      });
      await pruneWalkIns(transaction, actor.trustedNowMilliseconds);
    });
  } catch {
    return null;
  }
  requestSyncAfterAction();
  return summary;
}

/** "Cancel request": the queued `POST …/cancel`; nothing is logged or counted. */
export async function cancelWalkIn(walkInId: string): Promise<void> {
  const gateDatabase = getGateDatabase();
  const stored = gateDesk.walkIn(walkInId);
  if (gateDatabase === null || stored === null) {
    return;
  }
  const requestId = await createGateId();
  await gateDatabase.transaction(async (transaction) => {
    if (stored.serverId !== null) {
      await outboxRepository.enqueueRequest(transaction, {
        id: requestId,
        method: "POST",
        path: "/guard/walk-ins/cancel",
        body: { walkInRequestId: stored.serverId },
        dependsOn: [],
        label: copy.outbox.walkInCancel(stored.visitorName.trim()),
        createdAt: new Date(trustedNow()).toISOString(),
      });
      await setWalkInStatus(transaction, stored.id, {
        status: "CANCELLED",
        nowMilliseconds: trustedNow(),
      });
    } else {
      await transaction.execute("DELETE FROM walk_in_requests WHERE id = ?", [
        stored.id,
      ]);
    }
  });
  requestSyncAfterAction();
}

/**
 * The guard recorded what the resident said on a call. An approval, or a
 * refusal, is stored on the request so the screens move on; the turn-away
 * itself is `turnAwayWalkIn`.
 */
export async function recordWalkInCallOutcome(
  walkInId: string,
  outcome: WalkInCallOutcome,
  decidedByFirstName: string | null,
): Promise<void> {
  await getGateDatabase()?.transaction((transaction) =>
    setWalkInStatus(transaction, walkInId, {
      status:
        outcome === "APPROVED"
          ? "APPROVED"
          : outcome === "RESIDENT_SAID_NO"
            ? "DECLINED"
            : "NO_ANSWER",
      decidedByFirstName: outcome === "NO_ANSWER" ? null : decidedByFirstName,
      decidedVia: outcome === "NO_ANSWER" ? null : "MASKED_CALL",
      denyReason:
        outcome === "APPROVED" ? null : denyReasonForCallOutcome(outcome),
      nowMilliseconds: trustedNow(),
    }),
  );
}

/**
 * "Ask the visitor to wait". A request that is still open on the platform
 * is watched again; one that has run out is asked again as a new request
 * with the same visitor, house and photo. Resolves the id of the walk-in
 * the waiting screen should show.
 */
export async function keepWaitingForWalkIn(walkInId: string): Promise<string> {
  const gateDatabase = getGateDatabase();
  const stored = gateDesk.walkIn(walkInId);
  if (gateDatabase === null || stored === null) {
    return walkInId;
  }
  const now = trustedNow();
  const isStillOpen =
    stored.serverId !== null &&
    stored.expiresAtMilliseconds !== null &&
    now < stored.expiresAtMilliseconds;
  if (isStillOpen) {
    if (stored.status === "NO_ANSWER") {
      await gateDatabase.transaction((transaction) =>
        setWalkInStatus(transaction, walkInId, {
          status: "PENDING",
          nowMilliseconds: now,
        }),
      );
    }
    return walkInId;
  }
  // Run out: the same form under a new id, so the platform asks afresh.
  const nextWalkInId = await createGateId();
  await gateDatabase.transaction((transaction) =>
    saveWalkIn(transaction, {
      id: nextWalkInId,
      unitId: stored.unitId,
      unitLabel: stored.unitLabel,
      hostFirstName: stored.hostFirstName,
      visitorName: stored.visitorName,
      purpose: stored.purpose,
      idType: stored.idType,
      photoMediaId: stored.photoMediaId,
      status: "DRAFT",
      nowMilliseconds: now,
    }),
  );
  const outcome = await sendWalkInRequest(nextWalkInId);
  if (outcome.kind !== "sent") {
    // Not asked (no signal, or refused): the form is shown, ready to send.
    return nextWalkInId;
  }
  await discardWalkIn(walkInId);
  return nextWalkInId;
}
