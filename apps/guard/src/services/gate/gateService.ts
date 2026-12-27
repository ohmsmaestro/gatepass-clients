import type { Schema } from "@gatepass/api-client";
import { formatDuration, formatGateCode, formatTime } from "@gatepass/core";
import {
  currentGuardToken,
  guardApi,
  hasGuardToken,
  setGuardToken,
} from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import {
  type CheckInResult,
  type GateActor,
  type ShiftTotals,
  type VerificationTrace,
  recordCheckIn,
  recordCheckOut,
  recordDenial,
  recordShiftEnd,
} from "../../data/repositories/gateActions";
import type { StoredVisit } from "../../data/repositories/gateCache";
import { gateCache } from "../../data/repositories/gateCacheRepository";
import { metaRepository } from "../../data/repositories/metaRepository";
import { outboxRepository } from "../../data/repositories/outboxRepository";
import { sessionRepository } from "../../data/repositories/sessionRepository";
import {
  type DenyReason,
  type PassType,
  type VerificationResult,
  type VerifierContext,
  passFromCache,
  verifyCode,
  verifyQr,
} from "../../domain/verifier/verifier";
import {
  mapOnlineVerdict,
  verdictChange,
} from "../../domain/verifier/onlineVerdict";
import {
  type VisitCategory,
  computeAllowedUntil,
} from "../../domain/visits/visitRules";
import { copy } from "../../i18n/en";
import { useDeviceStore } from "../../state/deviceStore";
import { isClockInDoubt, trustedNow } from "../clock/trustedClock";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { createUuidVersion7, loadDeviceCrypto } from "../crypto/ed25519";
import { applySyncChange } from "../sync/applySyncChanges";
import { recordMetric, trackEvent } from "../telemetry/telemetry";
import { requestSyncAfterAction, requestSyncWithin } from "../sync/syncEngine";

/**
 * The gate use cases behind the scan, verdict, on-site and handover
 * screens: verify, check in, check out, log a denial, end the shift. Each
 * write is one transaction (`data/repositories/gateActions`) and works with
 * no signal; the sync engine uploads it afterwards.
 */

/**
 * Estates are in Nigeria (Africa/Lagos, UTC+1, no daylight saving); the
 * shared date helpers make the same assumption.
 */
export const ESTATE_UTC_OFFSET_MINUTES = 60;

const CATEGORY_BY_TYPE: Record<PassType, VisitCategory> = {
  GUEST: "GUEST",
  DELIVERY: "DELIVERY",
  STAFF: "STAFF",
  EVENT: "EVENT_GUEST",
};

/** A verdict with how long it took, as the verdict screens receive it. */
export interface GateVerification {
  result: VerificationResult;
  verifyMilliseconds: number;
  /** `ONLINE` once the platform's double-check replaced or confirmed the verdict. */
  verifiedMode: "OFFLINE" | "ONLINE";
  /** The scanned text, kept for the online double-check. */
  scannedToken: string | null;
}

async function createId(): Promise<string> {
  const deviceCrypto = await loadDeviceCrypto();
  return createUuidVersion7(deviceCrypto.randomBytes(16), trustedNow());
}

async function buildVerifierContext(): Promise<VerifierContext | null> {
  const estate = metaRepository.get("estate");
  const gate = metaRepository.get("gate");
  if (estate === null || gate === null) {
    return null;
  }
  const lastSyncAt = metaRepository.get("last_sync_at");
  return {
    estateCode: estate.code,
    gateTag: gate.tag,
    nowMilliseconds: trustedNow(),
    utcOffsetMinutes: ESTATE_UTC_OFFSET_MINUTES,
    isClockInDoubt: isClockInDoubt(),
    lastSyncAtMilliseconds: lastSyncAt === null ? null : Date.parse(lastSyncAt),
    lookups: gateCache.lookups,
    ed25519: await loadDeviceCrypto(),
  };
}

/** Telemetry of one verdict: numbers and codes only, nothing of the pass holder. */
async function recordVerification(
  verification: GateVerification,
  lastSyncAtMilliseconds: number | null,
): Promise<void> {
  const { result } = verification;
  recordMetric(
    "verify_ms",
    verification.verifyMilliseconds,
    `${result.entryMethod}.${result.verdict}`,
  );
  const guardId = sessionRepository.current()?.guardId ?? null;
  let guardHash: string | null = null;
  if (guardId !== null) {
    try {
      guardHash = (await loadDeviceCrypto()).fingerprint(guardId);
    } catch {
      // Without the native library the event goes without a guard.
    }
  }
  trackEvent(
    "verify_completed",
    {
      method: result.entryMethod,
      verdict: result.verdict,
      reason: result.reason,
      passType: result.pass?.type ?? null,
      verifyMs: Math.round(verification.verifyMilliseconds),
      offline: useDeviceStore.getState().connectivity !== "online",
      cacheAgeSec:
        lastSyncAtMilliseconds === null
          ? null
          : Math.max(
              0,
              Math.round((trustedNow() - lastSyncAtMilliseconds) / 1000),
            ),
    },
    guardHash,
  );
}

/**
 * Judges a scanned QR against the local cache. `null` when the text is not
 * a Gatepass code (a toast, nothing logged) or the phone is not enrolled.
 * `isRecheck` is the silent second look at an open verdict: it is not
 * counted as a verification of its own.
 */
export async function verifyScannedText(
  scannedText: string,
  isRecheck = false,
): Promise<GateVerification | null> {
  const context = await buildVerifierContext();
  if (context === null) {
    return null;
  }
  const startedAt = globalThis.performance.now();
  const result = verifyQr(scannedText, context);
  if (result === null) {
    if (!isRecheck) {
      trackEvent("scan_failed", { cause: "NOT_GATEPASS" });
    }
    return null;
  }
  const verification: GateVerification = {
    result,
    verifyMilliseconds: globalThis.performance.now() - startedAt,
    verifiedMode: "OFFLINE",
    scannedToken: scannedText.trim(),
  };
  if (!isRecheck) {
    void recordVerification(verification, context.lastSyncAtMilliseconds);
  }
  return verification;
}

/** Judges a typed six-digit code against the local cache. */
export async function verifyTypedCode(
  gateCode: string,
  isRecheck = false,
): Promise<GateVerification | null> {
  const context = await buildVerifierContext();
  if (context === null) {
    return null;
  }
  const startedAt = globalThis.performance.now();
  const result = verifyCode(gateCode, context);
  const verification: GateVerification = {
    result,
    verifyMilliseconds: globalThis.performance.now() - startedAt,
    verifiedMode: "OFFLINE",
    scannedToken: null,
  };
  if (!isRecheck) {
    void recordVerification(verification, context.lastSyncAtMilliseconds);
  }
  return verification;
}

/**
 * Passes whose verdict has become a fact while its screen was open: the
 * guard checked the visitor in or logged the denial. Keyed by pass id with
 * the steady-clock time, so a screen opened later is judged afresh.
 */
const settledPassAt = new Map<string, number>();

function markVerdictSettled(verification: GateVerification): void {
  const passId = verification.result.pass?.id;
  if (passId !== undefined) {
    settledPassAt.set(passId, globalThis.performance.now());
  }
}

/** A change to any of these can change a verdict (SYSTEM_DESIGN section 7). */
const VERDICT_TABLES: readonly string[] = [
  "passes",
  "tombstones",
  "units",
  "signing_keys",
  "device_keys",
  "reserved_codes",
  "watchlist",
];

/**
 * Keeps an open verdict honest (SYSTEM_DESIGN section 9, GRD-141): when
 * the cache changes while the screen is up, the same QR or code is judged
 * again, and `onDowngrade` receives the new verdict when it is worse — a
 * pass revoked before "Check in" flips the screen to Deny. Once the guard
 * has checked the visitor in or logged the denial the entry is a fact and
 * nothing is re-judged. A verdict the platform gave (`ONLINE`) stands.
 *
 * Returns the function that stops watching.
 */
export function watchOpenVerdict(
  verification: GateVerification,
  onDowngrade: (nextVerification: GateVerification) => void,
): () => void {
  const gateDatabase = getGateDatabase();
  const { result } = verification;
  const hasSubject =
    verification.scannedToken !== null || result.codeEntered !== null;
  if (
    gateDatabase === null ||
    !hasSubject ||
    verification.verifiedMode !== "OFFLINE"
  ) {
    return () => undefined;
  }
  const startedAt = globalThis.performance.now();
  let isWatching = true;
  let isJudging = false;

  async function judgeAgain(): Promise<void> {
    if (isJudging) {
      return;
    }
    isJudging = true;
    try {
      const nextVerification =
        verification.scannedToken !== null
          ? await verifyScannedText(verification.scannedToken, true)
          : result.codeEntered !== null
            ? await verifyTypedCode(result.codeEntered, true)
            : null;
      if (!isWatching || nextVerification === null) {
        return;
      }
      const passIds = [result.pass?.id, nextVerification.result.pass?.id];
      const isSettled = passIds.some(
        (passId) =>
          passId !== undefined &&
          (settledPassAt.get(passId) ?? Number.NEGATIVE_INFINITY) >= startedAt,
      );
      if (
        !isSettled &&
        verdictChange(result.verdict, nextVerification.result.verdict) ===
          "downgrade"
      ) {
        isWatching = false;
        onDowngrade(nextVerification);
      }
    } finally {
      isJudging = false;
    }
  }

  const stopListening = gateDatabase.onChange((changedTables) => {
    if (
      isWatching &&
      changedTables.some((changedTable) =>
        VERDICT_TABLES.includes(changedTable),
      )
    ) {
      void judgeAgain();
    }
  });
  return () => {
    isWatching = false;
    stopListening();
  };
}

/** Local verdicts the platform is asked about once they are on screen (section 7.4). */
export function needsOnlineDoubleCheck(result: VerificationResult): boolean {
  return (
    (result.verdict === "DENY" && result.denyReason === "UNKNOWN_CODE") ||
    result.reason === "CANNOT_CONFIRM" ||
    result.reason === "RESERVED_CODE"
  );
}

/**
 * The online double-check (SYSTEM_DESIGN section 9). The platform's answer
 * is mapped onto the same verdict vocabulary the local verifier uses, so it
 * can make the verdict better (a pass this phone had not synced yet) or
 * worse (a pass revoked a moment ago). What comes with the answer is
 * cached first: the pass record, and the tombstone of a pass that is over.
 *
 * Resolves a verification when the platform answered: a new one when its
 * verdict or reason differs from the local one, and the same `result`
 * object marked `ONLINE` when it says the same. An answer this build does
 * not know, a timeout or no signal resolve `null`: the local verdict stays.
 */
export async function doubleCheckOnline(
  verification: GateVerification,
): Promise<GateVerification | null> {
  const { result } = verification;
  if (
    verification.verifiedMode === "ONLINE" ||
    !needsOnlineDoubleCheck(result) ||
    !hasGuardToken()
  ) {
    return null;
  }
  const subject =
    verification.scannedToken !== null
      ? { token: verification.scannedToken }
      : result.codeEntered !== null
        ? { gateCode: result.codeEntered }
        : null;
  const gateDatabase = getGateDatabase();
  if (subject === null || gateDatabase === null) {
    return null;
  }
  const startedAt = globalThis.performance.now();
  let answer: Schema<"GuardVerifyResponse">;
  try {
    answer = await guardApi.verifyOnline(subject);
  } catch {
    return null;
  }
  const passRecord = answer.pass;
  const tombstoneRecord = answer.tombstone;
  if (passRecord !== undefined || tombstoneRecord !== undefined) {
    await gateDatabase.transaction(async (transaction) => {
      if (passRecord !== undefined) {
        await applySyncChange(transaction, {
          collection: "passes",
          op: "UPSERT",
          record: passRecord,
        } as Schema<"GuardSyncChange">);
      }
      if (tombstoneRecord !== undefined) {
        await applySyncChange(transaction, {
          collection: "tombstones",
          op: "UPSERT",
          record: tombstoneRecord,
        } as Schema<"GuardSyncChange">);
      }
    });
  }
  const passId = passRecord?.id ?? tombstoneRecord?.passId ?? result.pass?.id;
  const cachedPass =
    passId === undefined ? null : gateCache.lookups.passById(passId);
  const pass = cachedPass === null ? result.pass : passFromCache(cachedPass);
  const online = mapOnlineVerdict(
    { verdict: answer.verdict, reason: answer.reason },
    { entryMethod: result.entryMethod, passType: pass?.type ?? null },
  );
  if (online === null || (online.needsPass && pass === null)) {
    return null;
  }
  if (online.verdict === result.verdict && online.reason === result.reason) {
    // The platform says the same: the verdict stays, and the screen may now
    // say so in the platform's name ("This code is not valid") instead of
    // speaking only for this phone ("This code isn't on this phone").
    return {
      ...verification,
      verifyMilliseconds: globalThis.performance.now() - startedAt,
      verifiedMode: "ONLINE",
    };
  }
  const watchlistEntry =
    answer.watchlist === undefined
      ? result.watchlistEntry
      : {
          id: answer.watchlist.entryId,
          nameOrDescription: pass?.guestName ?? "",
          reason: answer.watchlist.reason,
          action: answer.watchlist.action,
          expiresAtMilliseconds: null,
        };
  return {
    result: {
      ...result,
      verdict: online.verdict,
      reason: online.reason,
      denyReason: online.denyReason,
      screen: online.screen,
      pass: online.needsPass ? pass : null,
      tombstone:
        passId === undefined
          ? result.tombstone
          : (gateCache.lookups.tombstone(passId) ?? result.tombstone),
      watchlistEntry,
      eventAdmitted:
        pass === null || pass.event === null
          ? null
          : pass.event.admitted + gateCache.lookups.pendingAdmitted(pass.id),
    },
    verifyMilliseconds: globalThis.performance.now() - startedAt,
    verifiedMode: "ONLINE",
    scannedToken: verification.scannedToken,
  };
}

/** A new time-ordered id for an event, a visit or a queued request. */
export function createGateId(): Promise<string> {
  return createId();
}

/** Who is acting at the gate now; `null` when no guard is signed in. */
export function currentGateActor(): GateActor | null {
  return currentActor();
}

function currentActor(): GateActor | null {
  const session = sessionRepository.current();
  if (session === null) {
    return null;
  }
  return {
    guardId: session.guardId,
    shiftId: session.shiftId,
    gateId: metaRepository.get("gate")?.id ?? null,
    trustedNowMilliseconds: trustedNow(),
    deviceNowMilliseconds: Date.now(),
    wasOffline: useDeviceStore.getState().connectivity !== "online",
  };
}

function traceOf(
  verification: GateVerification,
  plateWatchlistEntryId: string | null = null,
): VerificationTrace {
  const { result } = verification;
  return {
    entryMethod: result.entryMethod,
    verdict: result.verdict,
    path: result.path,
    verifiedMode: verification.verifiedMode,
    verifyMilliseconds: verification.verifyMilliseconds,
    tokenVersion: result.tokenVersion,
    tokenKeyId: result.tokenKeyId,
    watchlist:
      plateWatchlistEntryId !== null
        ? { entryId: plateWatchlistEntryId, matchedOn: "PLATE" }
        : result.watchlistEntry !== null
          ? { entryId: result.watchlistEntry.id, matchedOn: "NAME" }
          : null,
  };
}

export const PASS_TYPE_LABEL: Record<PassType, string> = {
  GUEST: copy.pass.typeGuest,
  DELIVERY: copy.pass.typeDelivery,
  STAFF: copy.pass.typeStaff,
  EVENT: copy.pass.typeEvent,
};

export const VISIT_CATEGORY_LABEL: Record<VisitCategory, string> = {
  GUEST: copy.pass.typeGuest,
  DELIVERY: copy.pass.typeDelivery,
  STAFF: copy.pass.typeStaff,
  EVENT_GUEST: copy.pass.typeEvent,
  WALK_IN: copy.pass.typeWalkIn,
};

/**
 * What a visit is called on the on-site list (88): the pass type; a visitor
 * without a pass is a "Walk-in" whatever they came for.
 */
export function visitTypeLabel(visit: Pick<StoredVisit, "category">): string {
  return VISIT_CATEGORY_LABEL[visit.category];
}

/**
 * The hand-over line of 73: a walk-in is named by what the person came for
 * when the phone knows it ("Artisan · House 7").
 */
export function visitPurposeLabel(
  visit: Pick<StoredVisit, "category" | "walkInPurpose">,
): string {
  if (visit.category === "WALK_IN" && visit.walkInPurpose !== null) {
    return copy.walkIn.purposes[visit.walkInPurpose];
  }
  return VISIT_CATEGORY_LABEL[visit.category];
}

/** The identity card of 89: "Artisan · walk-in" for a visitor without a pass. */
export function visitCheckOutLabel(
  visit: Pick<StoredVisit, "category" | "walkInPurpose">,
): string {
  if (visit.category === "WALK_IN" && visit.walkInPurpose !== null) {
    return copy.walkIn.purposeWalkIn(copy.walkIn.purposes[visit.walkInPurpose]);
  }
  return VISIT_CATEGORY_LABEL[visit.category];
}

export interface CheckInRequest {
  verification: GateVerification;
  /** Event passes: the stepper value or the ticked guests' total. */
  partySize?: number;
  /** Event passes in guest-list mode. */
  eventGuests?: { position: number; name: string }[];
  plate: string | null;
  isIdHeld: boolean;
  /** A watchlist `WARN` on the plate the guard chose to let in. */
  plateWatchlistEntryId?: string | null;
  /** The photo taken at the gate; it uploads after the event. */
  photoMediaId?: string | null;
}

/** What 83 · Checked in shows; a plain value so it can be a route parameter. */
export interface CheckedInSummary {
  category: VisitCategory;
  visitorName: string;
  partySize: number;
  hostName: string;
  unitLabel: string;
  plate: string | null;
  isIdHeld: boolean;
  checkedInAtMilliseconds: number;
  wasOffline: boolean;
  deliveryLimitMinutes: number;
  event: { name: string | null; admitted: number; limit: number } | null;
  /** Walk-ins: "Allowed until 4:17 pm." */
  allowedUntilMilliseconds?: number;
}

export type CheckInOutcome =
  | { status: "checkedIn"; summary: CheckedInSummary }
  | { status: "alreadyCheckedIn" }
  | { status: "failed" };

/**
 * "Check in": the `CHECK_IN` event, the visit, the counters and the log row
 * in one transaction. The confirmation is shown only after it committed.
 */
export async function checkInVisitor(
  request: CheckInRequest,
): Promise<CheckInOutcome> {
  const { result } = request.verification;
  const pass = result.pass;
  const actor = currentActor();
  const gateDatabase = getGateDatabase();
  if (pass === null || actor === null || gateDatabase === null) {
    return { status: "failed" };
  }
  const rules = gateCache.rules();
  const category = CATEGORY_BY_TYPE[pass.type];
  const eventGuests = request.eventGuests ?? [];
  const partySize =
    request.partySize ?? (pass.type === "EVENT" ? 1 : pass.partySize);
  const visitorName =
    eventGuests.length > 0
      ? eventGuests.map((guest) => guest.name).join(", ")
      : (pass.guestName ??
        (pass.type === "DELIVERY"
          ? copy.pass.dispatchRider
          : pass.type === "EVENT"
            ? copy.pass.guests
            : copy.pass.unnamedGuest));
  const allowedUntilMilliseconds = computeAllowedUntil({
    category,
    checkedInAtMilliseconds: actor.trustedNowMilliseconds,
    passValidUntilMilliseconds: pass.validUntilMilliseconds,
    leaveByMinutes: pass.schedule?.leaveByMinutes ?? null,
    deliveryLimitMinutes: rules.deliveryLimitMinutes,
    walkInLimitMinutes: rules.walkInLimitMinutes,
    utcOffsetMinutes: ESTATE_UTC_OFFSET_MINUTES,
  });
  const eventId = await createId();
  const visitId = await createId();

  // From here the entry is the guard's decision: the open verdict is no
  // longer re-judged when the cache changes.
  markVerdictSettled(request.verification);
  let checkIn: CheckInResult;
  try {
    checkIn = await gateDatabase.transaction((transaction) =>
      recordCheckIn(transaction, actor, {
        eventId,
        visitId,
        trace: traceOf(
          request.verification,
          request.plateWatchlistEntryId ?? null,
        ),
        passId: pass.id,
        isSingleEntry: pass.isSingleEntry,
        category,
        visitorName,
        company: pass.company,
        unitId: pass.unitId,
        unitLabel: pass.unitLabel,
        partySize,
        plate: request.plate,
        isIdHeld: request.isIdHeld,
        allowedUntilMilliseconds,
        eventGuestPositions: eventGuests.map((guest) => guest.position),
        label: copy.outbox.checkIn(visitorName),
        logTitle: copy.shiftLog.checkedIn(visitorName),
        logDetail: copy.shiftLog.passDetail(
          PASS_TYPE_LABEL[pass.type],
          pass.unitLabel,
        ),
        photoRef: request.photoMediaId ? `media:${request.photoMediaId}` : null,
        photoMediaId: request.photoMediaId ?? null,
      }),
    );
  } catch {
    return { status: "failed" };
  }
  if (checkIn.status === "alreadyCheckedIn") {
    return { status: "alreadyCheckedIn" };
  }
  requestSyncAfterAction();
  return {
    status: "checkedIn",
    summary: {
      category,
      visitorName,
      partySize,
      hostName: pass.hostName,
      unitLabel: pass.unitLabel,
      plate: request.plate,
      isIdHeld: request.isIdHeld,
      checkedInAtMilliseconds: checkIn.checkedInAtMilliseconds,
      wasOffline: actor.wasOffline,
      deliveryLimitMinutes: rules.deliveryLimitMinutes,
      event:
        pass.event === null
          ? null
          : {
              name: pass.event.name,
              admitted:
                (result.eventAdmitted ?? pass.event.admitted) + partySize,
              limit: pass.event.guestLimit,
            },
    },
  };
}

/**
 * Logs a denial for a verdict. Resolves the trusted time it was logged at,
 * or `null` when it could not be saved.
 */
export async function logDenial(
  verification: GateVerification,
  denyReasonOverride?: DenyReason,
): Promise<number | null> {
  const { result } = verification;
  const actor = currentActor();
  const gateDatabase = getGateDatabase();
  if (actor === null || gateDatabase === null) {
    return null;
  }
  const denyReason = denyReasonOverride ?? result.denyReason ?? "OTHER";
  const visitorName = result.pass?.guestName ?? null;
  const isUnknownTypedCode =
    result.pass === null && result.codeEntered !== null;
  const eventId = await createId();
  markVerdictSettled(verification);
  try {
    const denial = await gateDatabase.transaction((transaction) =>
      recordDenial(transaction, actor, {
        eventId,
        trace: traceOf(verification),
        denyReason,
        passId: result.pass?.id ?? null,
        codeEntered: isUnknownTypedCode ? result.codeEntered : null,
        label:
          result.pass === null
            ? copy.outbox.deniedUnknownCode
            : copy.outbox.denied(
                visitorName ?? PASS_TYPE_LABEL[result.pass.type],
              ),
        logTitle:
          visitorName !== null
            ? copy.shiftLog.turnedAway(visitorName)
            : result.pass !== null
              ? copy.shiftLog.turnedAwayCode(
                  formatGateCode(result.pass.gateCode),
                )
              : result.codeEntered !== null
                ? copy.shiftLog.turnedAwayCode(
                    formatGateCode(result.codeEntered),
                  )
                : copy.shiftLog.turnedAwayUnknown,
        logDetail: copy.shiftLog.denyReason[denyReason],
      }),
    );
    requestSyncAfterAction();
    return denial.loggedAtMilliseconds;
  } catch {
    return null;
  }
}

export interface CheckOutRequest {
  visit: StoredVisit;
  isIdReturned: boolean;
  isVehicleChecked: boolean;
  isQuick: boolean;
}

/** `CHECK_OUT` for a visit on the on-site list. Resolves whether it was saved. */
export async function checkOutVisitor(
  request: CheckOutRequest,
): Promise<"checkedOut" | "notInside" | "failed"> {
  const actor = currentActor();
  const gateDatabase = getGateDatabase();
  if (actor === null || gateDatabase === null) {
    return "failed";
  }
  const { visit } = request;
  const eventId = await createId();
  try {
    const checkOut = await gateDatabase.transaction((transaction) =>
      recordCheckOut(transaction, actor, {
        eventId,
        visitId: visit.id,
        isIdReturned: request.isIdReturned,
        isVehicleChecked: request.isVehicleChecked,
        isQuick: request.isQuick,
        label: copy.outbox.checkOut(visit.visitorName),
        logTitle: copy.shiftLog.checkedOut(visit.visitorName),
        logDetail: (minutesOnSite) =>
          copy.shiftLog.checkedOutDetail(
            visit.unitLabel,
            formatDuration(minutesOnSite),
          ),
      }),
    );
    if (checkOut.status === "checkedOut") {
      requestSyncAfterAction();
    }
    return checkOut.status;
  } catch {
    return "failed";
  }
}

/** What 99 · Shift ended shows; a plain value so it can be a route parameter. */
export interface ShiftEndedSummary {
  startedAtMilliseconds: number;
  endedAtMilliseconds: number;
  totals: ShiftTotals;
  visitorsInside: number;
  hasNote: boolean;
  nextGuardFirstName: string | null;
  /** The platform confirmed the handover and sent the shift report. */
  isReportSent: boolean;
  /** Start of this guard's next rostered shift, when one is on the phone. */
  nextShiftStartsAt: string | null;
}

const HANDOVER_SYNC_BUDGET_MILLISECONDS = 10_000;

/**
 * "End my shift" (SYSTEM_DESIGN section 14): a forced sync within 10
 * seconds, then `SHIFT_ENDED`, the queued handover and the local note in
 * one transaction, then one more attempt to deliver them. The session row
 * is cleared; the caller shows 99 and swaps the stacks afterwards.
 */
export async function endShift(input: {
  note: string;
  nextGuard: { id: string; firstName: string } | null;
  nextShiftStartsAt: string | null;
}): Promise<ShiftEndedSummary | null> {
  const session = sessionRepository.current();
  const gateDatabase = getGateDatabase();
  if (session === null || gateDatabase === null) {
    return null;
  }
  // Drain the outbox before sign-out; 10 seconds, then the shift ends anyway.
  await requestSyncWithin("handover", HANDOVER_SYNC_BUDGET_MILLISECONDS);

  const actor = currentActor();
  if (actor === null) {
    return null;
  }
  const gate = metaRepository.get("gate");
  const note = input.note.trim();
  const eventId = await createId();
  const requestId = await createId();
  const endedAt = new Date(actor.trustedNowMilliseconds).toISOString();
  const visitorsInside = gateCache.insideCount();
  // The handover is a `Guard` call; it keeps this session's token so it can
  // still be sent after the session is cleared here.
  const sessionToken = currentGuardToken();

  const totals = await gateDatabase.transaction(async (transaction) => {
    const shiftTotals = await recordShiftEnd(transaction, actor, {
      eventId,
      reason: "HANDOVER",
      // `POST /guard/shift/handover` needs a guard token. A guard who
      // signed in offline has none, so the note and the next guard travel
      // in the device-signed event instead.
      handover:
        sessionToken === null
          ? {
              note: note === "" ? null : note,
              nextGuardId: input.nextGuard?.id ?? null,
            }
          : null,
      label: copy.outbox.shiftEnd(session.guardFirstName),
      logTitle: copy.shiftLog.shiftEnded(session.guardFirstName),
      logDetail: gate?.name ?? null,
    });
    if (sessionToken !== null) {
      await outboxRepository.enqueueRequest(transaction, {
        id: requestId,
        method: "POST",
        path: "/guard/shift/handover",
        body: {
          ...(note === "" ? {} : { note }),
          ...(input.nextGuard === null
            ? {}
            : { nextGuardId: input.nextGuard.id }),
        },
        dependsOn: [eventId],
        label: copy.outbox.handover(session.guardFirstName),
        createdAt: endedAt,
        authToken: sessionToken,
      });
    }
    if (gate !== null) {
      await transaction.execute(
        `INSERT OR REPLACE INTO handover_notes (shift_event_id, gate_id,
           from_guard_first_name, ended_at, note, visitors_inside)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          eventId,
          gate.id,
          session.guardFirstName,
          endedAt,
          note === "" ? null : note,
          visitorsInside,
        ],
      );
    }
    await sessionRepository.clear(transaction, { hasShiftEnded: true });
    return shiftTotals;
  });

  // One more cycle so the shift end and the handover leave now when they can.
  await requestSyncWithin("handover", HANDOVER_SYNC_BUDGET_MILLISECONDS);
  const handoverRow = await gateDatabase.transaction((transaction) =>
    transaction.query<{ state: string; result_json: string | null }>(
      "SELECT state, result_json FROM outbox_requests WHERE id = ?",
      [requestId],
    ),
  );
  let platformAnswer: Schema<"GuardHandoverResponse"> | null = null;
  if (handoverRow[0]?.state === "ACCEPTED" && handoverRow[0].result_json) {
    try {
      platformAnswer = JSON.parse(
        handoverRow[0].result_json,
      ) as Schema<"GuardHandoverResponse">;
    } catch {
      platformAnswer = null;
    }
  }

  // The guard is signed out of this phone. The stored session stays in
  // memory until 99 is left, so the shift stack stays mounted under it.
  setGuardToken(null);
  await deviceKeyStore.clearGuardToken();

  return {
    startedAtMilliseconds: Date.parse(session.startedAt ?? session.signedInAt),
    endedAtMilliseconds: actor.trustedNowMilliseconds,
    // The platform's totals win when they differ (section 11.3).
    totals: platformAnswer?.totals ?? totals,
    visitorsInside: platformAnswer?.visitorsInside ?? visitorsInside,
    hasNote: note !== "",
    nextGuardFirstName: input.nextGuard?.firstName ?? null,
    isReportSent: platformAnswer?.reportSent ?? false,
    nextShiftStartsAt: input.nextShiftStartsAt,
  };
}

/** "2:14 pm" for a trusted time. */
export function clockTime(milliseconds: number): string {
  return formatTime(milliseconds);
}
