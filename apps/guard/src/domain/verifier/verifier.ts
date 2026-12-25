import { estateDayParts } from "../visits/visitRules";
import {
  type WatchlistEntry,
  isMatchableName,
  normaliseName,
  strongestWatchlistEntry,
} from "../watchlist/watchlist";
import {
  type ParsedPassToken,
  type PassTypeCode,
  asciiBytes,
  parsePassToken,
} from "./token";

/**
 * The offline pass verifier (guard SYSTEM_DESIGN section 7; platform
 * SYSTEM_DESIGN section 9.6).
 *
 * Pure TypeScript with no React Native imports and no I/O: time, keys and
 * every lookup are parameters, so the same code runs on the gate phone and
 * under Node. The steps and their order are those of section 7.2 (QR) and
 * 7.3 (typed code); `path` in the result lists the step numbers that ran.
 */
export type PassType = "GUEST" | "DELIVERY" | "STAFF" | "EVENT";

export interface Ed25519Verifier {
  verify(
    signature: Uint8Array,
    message: Uint8Array,
    publicKey: Uint8Array,
  ): boolean;
}

/** A staff schedule; `dayMask` bit 0 = Sunday … bit 6 = Saturday, as in the token. */
export interface StaffSchedule {
  roleLabel: string | null;
  dayMask: number;
  arriveFromMinutes: number;
  leaveByMinutes: number;
}

export interface EventDetails {
  name: string | null;
  guestLimit: number;
  /** The platform's count at the last pull. */
  admitted: number;
  mode: "OPEN_CODE" | "GUEST_LIST";
}

/** A pass as the `passes` table holds it. */
export interface CachedPass {
  id: string;
  version: number;
  type: PassType;
  status: "SCHEDULED" | "ACTIVE" | "PAUSED";
  unitId: string;
  unitLabel: string;
  guestName: string | null;
  hostName: string;
  company: string | null;
  partySize: number;
  isSingleEntry: boolean;
  validFromMilliseconds: number;
  validUntilMilliseconds: number;
  gateCode: string;
  gateTag: string | null;
  note: string | null;
  schedule: StaffSchedule | null;
  event: EventDetails | null;
  staffPhotoUrl: string | null;
  entriesUsed: number;
  createdAtMilliseconds: number | null;
  visitsThisMonth: number | null;
  /** The pass has a tombstone; the row is kept so its typed code explains itself. */
  isRetired: boolean;
}

export type TombstoneReason = "REVOKED" | "EXPIRED" | "ENDED" | "USED";

export interface PassTombstone {
  passId: string;
  version: number;
  reason: TombstoneReason;
  atMilliseconds: number;
  byFirstName: string | null;
}

export interface StoredSigningKey {
  keyId: string;
  /** 32 raw bytes; `null` when the stored text could not be read. */
  publicKey: Uint8Array | null;
  status: "ACTIVE" | "RETIRING" | "RETIRED";
  notBeforeMilliseconds: number;
  notAfterMilliseconds: number;
}

export interface UnitAccess {
  label: string;
  isAccessPaused: boolean;
}

/** The latest visit known for a pass, on this phone or synced. */
export interface PassVisit {
  checkedInAtMilliseconds: number;
  /** The gate that let the visitor in; `null` when unknown. */
  gateId: string | null;
}

/** Everything the verifier may read. All lookups are synchronous indexed reads. */
export interface VerifierLookups {
  signingKey(keyId: string): StoredSigningKey | null;
  passById(passId: string): CachedPass | null;
  /** By typed code, passes without a tombstone only. */
  passByGateCode(gateCode: string): CachedPass | null;
  /** By typed code, the most recently tombstoned pass. */
  retiredPassByGateCode(gateCode: string): CachedPass | null;
  tombstone(passId: string): PassTombstone | null;
  /** A code a resident's phone reserved for passes made offline. */
  isCodeReserved(gateCode: string): boolean;
  unit(unitId: string): UnitAccess | null;
  latestVisitForPass(passId: string): PassVisit | null;
  /** Σ party size of this phone's check-ins for the pass the platform has not accepted yet. */
  pendingAdmitted(passId: string): number;
  watchlistByName(normalisedName: string): WatchlistEntry[];
}

export interface VerifierContext {
  /** `meta.estate.code`, compared with the token's `e`. */
  estateCode: string;
  /** `meta.gate.tag`, compared with the token's `a`. */
  gateTag: string;
  /** Trusted now, epoch milliseconds. */
  nowMilliseconds: number;
  /** The estate's offset from UTC in minutes (Africa/Lagos = 60). */
  utcOffsetMinutes: number;
  isClockInDoubt: boolean;
  /** The last successful sync; `null` = never. */
  lastSyncAtMilliseconds: number | null;
  lookups: VerifierLookups;
  ed25519: Ed25519Verifier;
}

export type Verdict = "ALLOW" | "CHECK" | "DENY";

/** Why the verdict was reached: one value per row of the decision table (7.5). */
export type VerdictReason =
  | "VALID"
  | "MALFORMED"
  | "OTHER_ESTATE"
  | "BAD_SIGNATURE"
  | "UNKNOWN_KEY"
  | "UNKNOWN_CODE"
  | "CANNOT_CONFIRM"
  | "REVOKED"
  | "ALREADY_USED"
  | "ENDED"
  | "ACCESS_PAUSED"
  | "PASS_PAUSED"
  | "NOT_YET_VALID"
  | "EXPIRED"
  | "OUTSIDE_SCHEDULE"
  | "LIMIT_REACHED"
  | "OTHER_GATE"
  | "RESERVED_CODE"
  | "CLOCK_DOUBT"
  | "WATCHLIST_STOP"
  | "WATCHLIST_WARN";

/** `GuardDenyReason` of the contract: what a denial is logged with. */
export type DenyReason =
  | "REVOKED"
  | "EXPIRED"
  | "NOT_YET_VALID"
  | "UNKNOWN_CODE"
  | "ACCESS_PAUSED"
  | "PASS_PAUSED"
  | "ALREADY_USED"
  | "LIMIT_REACHED"
  | "OUTSIDE_SCHEDULE"
  | "WATCHLIST_STOP"
  | "REFUSED_ID"
  | "RESIDENT_DECLINED"
  | "NO_ANSWER"
  | "OTHER";

/** The verdict screens, by route name (= design file base name). */
export type VerdictScreen =
  | "GuardResult"
  | "GuardCheck"
  | "GuardDeny"
  | "GuardDelivery"
  | "GuardStaffResult"
  | "GuardEvent"
  | "GuardExpired"
  | "GuardInvalid";

/** The pass as the verdict screen shows it: the cached record, else the token's fields. */
export interface VerifiedPass {
  id: string;
  version: number;
  type: PassType;
  unitId: string;
  unitLabel: string;
  /** Full name from the cache, else the first name the token carries. */
  guestName: string | null;
  hostName: string;
  company: string | null;
  partySize: number;
  isSingleEntry: boolean;
  validFromMilliseconds: number;
  validUntilMilliseconds: number;
  gateCode: string;
  gateTag: string | null;
  note: string | null;
  schedule: StaffSchedule | null;
  event: EventDetails | null;
  staffPhotoUrl: string | null;
  createdAtMilliseconds: number | null;
  visitsThisMonth: number | null;
  /** False when only the token is known (not synced yet, or made offline). */
  isCached: boolean;
}

export interface VerificationResult {
  verdict: Verdict;
  reason: VerdictReason;
  /** What a denial from this screen is logged with; `null` on Allow. */
  denyReason: DenyReason | null;
  screen: VerdictScreen;
  /** Step numbers of section 7.2 that ran, in order. */
  path: number[];
  entryMethod: "QR" | "CODE";
  pass: VerifiedPass | null;
  tombstone: PassTombstone | null;
  /** Set on `ALREADY_USED` when a visit explains it. */
  previousVisit: PassVisit | null;
  watchlistEntry: WatchlistEntry | null;
  /** Event passes: people already in, counting this phone's unsent check-ins. */
  eventAdmitted: number | null;
  /** The typed code, for typed entries; logged with an unknown code. */
  codeEntered: string | null;
  tokenKeyId: string | null;
  tokenVersion: number | null;
}

/** `null` = the text is not a Gatepass code: a toast, nothing logged (row 1). */
export type QrVerification = VerificationResult | null;

const STEP_PARSE = 1;
const STEP_ESTATE = 2;
const STEP_AUTHENTICATE = 3;
const STEP_FRESHNESS = 4;
const STEP_PAUSES = 5;
const STEP_WINDOW = 6;
const STEP_USE_COUNT = 7;
const STEP_GATE = 8;
const STEP_WATCHLIST = 9;
const STEP_ALLOW = 10;

const MILLISECONDS_PER_MINUTE = 60_000;
/** Both window edges forgive this much clock drift. */
export const WINDOW_TOLERANCE_MILLISECONDS = 2 * MILLISECONDS_PER_MINUTE;
const SCHEDULE_TOLERANCE_MINUTES = 2;
/** With the clock in doubt, an edge this close cannot be trusted either way. */
const CLOCK_DOUBT_EDGE_MILLISECONDS = 10 * MILLISECONDS_PER_MINUTE;
/** An unknown key is a forgery only when the key list is this fresh. */
const KEY_LIST_FRESH_MILLISECONDS = 60 * MILLISECONDS_PER_MINUTE;

const PASS_TYPE_BY_CODE: Record<PassTypeCode, PassType> = {
  G: "GUEST",
  D: "DELIVERY",
  S: "STAFF",
  E: "EVENT",
};

const ALLOW_SCREEN_BY_TYPE: Record<PassType, VerdictScreen> = {
  GUEST: "GuardResult",
  DELIVERY: "GuardDelivery",
  STAFF: "GuardStaffResult",
  EVENT: "GuardEvent",
};

/** The cached record as a verdict screen shows it. */
export function passFromCache(cachedPass: CachedPass): VerifiedPass {
  return {
    id: cachedPass.id,
    version: cachedPass.version,
    type: cachedPass.type,
    unitId: cachedPass.unitId,
    unitLabel: cachedPass.unitLabel,
    guestName: cachedPass.guestName,
    hostName: cachedPass.hostName,
    company: cachedPass.company,
    partySize: cachedPass.partySize,
    isSingleEntry: cachedPass.isSingleEntry,
    validFromMilliseconds: cachedPass.validFromMilliseconds,
    validUntilMilliseconds: cachedPass.validUntilMilliseconds,
    gateCode: cachedPass.gateCode,
    gateTag: cachedPass.gateTag,
    note: cachedPass.note,
    schedule: cachedPass.schedule,
    event: cachedPass.event,
    staffPhotoUrl: cachedPass.staffPhotoUrl,
    createdAtMilliseconds: cachedPass.createdAtMilliseconds,
    visitsThisMonth: cachedPass.visitsThisMonth,
    isCached: true,
  };
}

function passFromToken(token: ParsedPassToken): VerifiedPass {
  const claims = token.claims;
  const type = PASS_TYPE_BY_CODE[claims.typeCode];
  return {
    id: claims.passId,
    version: claims.version,
    type,
    unitId: claims.unitId,
    unitLabel: claims.unitLabel,
    guestName: claims.guestFirstName,
    hostName: claims.hostName,
    company: null,
    partySize: type === "EVENT" ? 1 : claims.partySize,
    isSingleEntry: claims.entryRule === "1",
    validFromMilliseconds: claims.validFromSeconds * 1000,
    validUntilMilliseconds: claims.validUntilSeconds * 1000,
    gateCode: claims.gateCode,
    gateTag: claims.gateTag,
    note: null,
    schedule:
      claims.staffSchedule === null
        ? null
        : { roleLabel: null, ...claims.staffSchedule },
    event:
      type === "EVENT"
        ? {
            name: null,
            // `n` is the guest limit of an event pass.
            guestLimit: claims.partySize,
            admitted: 0,
            // A token that names nobody is a shared code.
            mode: "OPEN_CODE",
          }
        : null,
    staffPhotoUrl: null,
    createdAtMilliseconds: null,
    visitsThisMonth: null,
    isCached: false,
  };
}

/** Whether a staff schedule allows the estate's local time `nowMilliseconds`. */
export function isWithinStaffSchedule(
  schedule: StaffSchedule,
  nowMilliseconds: number,
  utcOffsetMinutes: number,
): boolean {
  const { weekday, minutesOfDay } = estateDayParts(
    nowMilliseconds,
    utcOffsetMinutes,
  );
  const isDayAllowed = (dayMask: number, day: number) =>
    ((dayMask >> day) & 1) === 1;
  const arriveFrom = schedule.arriveFromMinutes - SCHEDULE_TOLERANCE_MINUTES;
  const leaveBy = schedule.leaveByMinutes + SCHEDULE_TOLERANCE_MINUTES;
  if (schedule.leaveByMinutes >= schedule.arriveFromMinutes) {
    return (
      isDayAllowed(schedule.dayMask, weekday) &&
      minutesOfDay >= arriveFrom &&
      minutesOfDay <= leaveBy
    );
  }
  // A night schedule (10 pm – 6 am): the evening part belongs to today's
  // bit, the morning part to the day the shift started.
  if (minutesOfDay >= arriveFrom) {
    return isDayAllowed(schedule.dayMask, weekday);
  }
  if (minutesOfDay <= leaveBy) {
    return isDayAllowed(schedule.dayMask, (weekday + 6) % 7);
  }
  return false;
}

interface Subject {
  entryMethod: "QR" | "CODE";
  pass: VerifiedPass;
  /** The cached record, when there is one; its status and counters are read. */
  cachedPass: CachedPass | null;
  /** The version a tombstone must reach to win: the token's, or the cache's. */
  presentedVersion: number;
  codeEntered: string | null;
  tokenKeyId: string | null;
  tokenVersion: number | null;
  path: number[];
}

function outcome(
  subject: Pick<
    Subject,
    "entryMethod" | "codeEntered" | "tokenKeyId" | "tokenVersion" | "path"
  > & { pass: VerifiedPass | null },
  verdict: Verdict,
  reason: VerdictReason,
  denyReason: DenyReason | null,
  screen: VerdictScreen,
  extras: Partial<
    Pick<
      VerificationResult,
      "tombstone" | "previousVisit" | "watchlistEntry" | "eventAdmitted"
    >
  > = {},
): VerificationResult {
  return {
    verdict,
    reason,
    denyReason,
    screen,
    path: [...subject.path],
    entryMethod: subject.entryMethod,
    pass: subject.pass,
    tombstone: extras.tombstone ?? null,
    previousVisit: extras.previousVisit ?? null,
    watchlistEntry: extras.watchlistEntry ?? null,
    eventAdmitted: extras.eventAdmitted ?? null,
    codeEntered: subject.codeEntered,
    tokenKeyId: subject.tokenKeyId,
    tokenVersion: subject.tokenVersion,
  };
}

/** Steps 4 to 10 of section 7.2, shared by a scanned QR and a typed code. */
function judgePass(
  subject: Subject,
  context: VerifierContext,
): VerificationResult {
  const { lookups, nowMilliseconds } = context;
  const { pass, cachedPass, path } = subject;
  const isTyped = subject.entryMethod === "CODE";

  // 4. Freshness: a tombstone at or above the presented version wins.
  path.push(STEP_FRESHNESS);
  const tombstone = lookups.tombstone(pass.id);
  let isExpiredByTombstone = false;
  if (tombstone !== null && tombstone.version >= subject.presentedVersion) {
    switch (tombstone.reason) {
      case "REVOKED":
        return outcome(
          subject,
          "DENY",
          "REVOKED",
          "REVOKED",
          isTyped ? "GuardInvalid" : "GuardDeny",
          { tombstone },
        );
      case "USED":
        return outcome(
          subject,
          "DENY",
          "ALREADY_USED",
          "ALREADY_USED",
          "GuardDeny",
          { tombstone, previousVisit: lookups.latestVisitForPass(pass.id) },
        );
      case "ENDED":
        return outcome(subject, "DENY", "ENDED", "OTHER", "GuardDeny", {
          tombstone,
        });
      case "EXPIRED":
        isExpiredByTombstone = true;
        break;
    }
  }

  // 5. Pauses.
  path.push(STEP_PAUSES);
  if (lookups.unit(pass.unitId)?.isAccessPaused === true) {
    return outcome(
      subject,
      "DENY",
      "ACCESS_PAUSED",
      "ACCESS_PAUSED",
      "GuardDeny",
    );
  }
  if (cachedPass?.status === "PAUSED") {
    return outcome(subject, "DENY", "PASS_PAUSED", "PASS_PAUSED", "GuardDeny");
  }

  // 6. Window.
  path.push(STEP_WINDOW);
  const startsIn = pass.validFromMilliseconds - nowMilliseconds;
  const endedAgo = nowMilliseconds - pass.validUntilMilliseconds;
  if (isExpiredByTombstone) {
    return outcome(subject, "CHECK", "EXPIRED", "EXPIRED", "GuardExpired", {
      tombstone,
    });
  }
  if (startsIn > WINDOW_TOLERANCE_MILLISECONDS) {
    return outcome(
      subject,
      "CHECK",
      "NOT_YET_VALID",
      "NOT_YET_VALID",
      "GuardCheck",
    );
  }
  if (endedAgo > WINDOW_TOLERANCE_MILLISECONDS) {
    return outcome(subject, "CHECK", "EXPIRED", "EXPIRED", "GuardExpired");
  }
  if (
    pass.type === "STAFF" &&
    pass.schedule !== null &&
    !isWithinStaffSchedule(
      pass.schedule,
      nowMilliseconds,
      context.utcOffsetMinutes,
    )
  ) {
    return outcome(
      subject,
      "CHECK",
      "OUTSIDE_SCHEDULE",
      "OUTSIDE_SCHEDULE",
      "GuardExpired",
    );
  }
  const isNearWindowEdge =
    Math.abs(startsIn) <= CLOCK_DOUBT_EDGE_MILLISECONDS ||
    Math.abs(endedAgo) <= CLOCK_DOUBT_EDGE_MILLISECONDS;

  // 7. Use count.
  path.push(STEP_USE_COUNT);
  if (pass.isSingleEntry) {
    const previousVisit = lookups.latestVisitForPass(pass.id);
    if (previousVisit !== null || (cachedPass?.entriesUsed ?? 0) >= 1) {
      return outcome(
        subject,
        "DENY",
        "ALREADY_USED",
        "ALREADY_USED",
        "GuardDeny",
        { previousVisit },
      );
    }
  }
  let eventAdmitted: number | null = null;
  if (pass.type === "EVENT" && pass.event !== null) {
    eventAdmitted = pass.event.admitted + lookups.pendingAdmitted(pass.id);
    if (pass.event.guestLimit - eventAdmitted <= 0) {
      return outcome(
        subject,
        "CHECK",
        "LIMIT_REACHED",
        "LIMIT_REACHED",
        "GuardCheck",
        { eventAdmitted },
      );
    }
  }

  // 8. Gate.
  path.push(STEP_GATE);
  if (pass.gateTag !== null && pass.gateTag !== context.gateTag) {
    return outcome(subject, "CHECK", "OTHER_GATE", "OTHER", "GuardCheck", {
      eventAdmitted,
    });
  }

  // Decision-table row 16 sits here: after the gate, before the watchlist.
  if (context.isClockInDoubt && isNearWindowEdge) {
    return outcome(subject, "CHECK", "CLOCK_DOUBT", "OTHER", "GuardCheck", {
      eventAdmitted,
    });
  }

  // 9. Watchlist, by the normalised full name.
  path.push(STEP_WATCHLIST);
  const normalisedGuestName =
    pass.guestName === null ? "" : normaliseName(pass.guestName);
  if (isMatchableName(normalisedGuestName)) {
    const watchlistEntry = strongestWatchlistEntry(
      lookups.watchlistByName(normalisedGuestName),
      nowMilliseconds,
    );
    if (watchlistEntry?.action === "STOP") {
      return outcome(
        subject,
        "DENY",
        "WATCHLIST_STOP",
        "WATCHLIST_STOP",
        "GuardInvalid",
        { watchlistEntry },
      );
    }
    if (watchlistEntry?.action === "WARN") {
      return outcome(
        subject,
        "CHECK",
        "WATCHLIST_WARN",
        "OTHER",
        "GuardCheck",
        { watchlistEntry, eventAdmitted },
      );
    }
  }

  // 10. Allow, routed by type.
  path.push(STEP_ALLOW);
  return outcome(
    subject,
    "ALLOW",
    "VALID",
    null,
    ALLOW_SCREEN_BY_TYPE[pass.type],
    { eventAdmitted },
  );
}

/**
 * Judges a scanned QR text. `null` when the text is not a Gatepass code
 * (decision table row 1): the scanner shows a toast and nothing is logged.
 */
export function verifyQr(
  scannedText: string,
  context: VerifierContext,
): QrVerification {
  const path = [STEP_PARSE];
  const unknownSubject = {
    entryMethod: "QR" as const,
    pass: null,
    codeEntered: null,
    tokenKeyId: null as string | null,
    tokenVersion: null as number | null,
    path,
  };

  // 1. Parse.
  const parsed = parsePassToken(scannedText);
  if (!parsed.isToken) {
    if (parsed.problem === "NOT_GATEPASS") {
      return null;
    }
    return outcome(
      unknownSubject,
      "DENY",
      "MALFORMED",
      "UNKNOWN_CODE",
      "GuardInvalid",
    );
  }
  const { token } = parsed;
  const claims = token.claims;
  unknownSubject.tokenKeyId = claims.keyId;
  unknownSubject.tokenVersion = claims.version;

  // 2. Estate.
  path.push(STEP_ESTATE);
  if (claims.estateCode !== context.estateCode) {
    return outcome(
      unknownSubject,
      "DENY",
      "OTHER_ESTATE",
      "UNKNOWN_CODE",
      "GuardInvalid",
    );
  }

  // 3. Authenticate.
  path.push(STEP_AUTHENTICATE);
  const signingKey = context.lookups.signingKey(claims.keyId);
  const isKeyUsable =
    signingKey !== null &&
    signingKey.publicKey !== null &&
    signingKey.status !== "RETIRED" &&
    context.nowMilliseconds >=
      signingKey.notBeforeMilliseconds - WINDOW_TOLERANCE_MILLISECONDS &&
    context.nowMilliseconds <=
      signingKey.notAfterMilliseconds + WINDOW_TOLERANCE_MILLISECONDS;
  if (!isKeyUsable || signingKey.publicKey === null) {
    const isKeyListFresh =
      context.lastSyncAtMilliseconds !== null &&
      context.nowMilliseconds - context.lastSyncAtMilliseconds <=
        KEY_LIST_FRESH_MILLISECONDS;
    return isKeyListFresh
      ? outcome(
          unknownSubject,
          "DENY",
          "UNKNOWN_KEY",
          "UNKNOWN_CODE",
          "GuardInvalid",
        )
      : // Nothing in an unauthenticated token is shown as fact.
        outcome(unknownSubject, "CHECK", "CANNOT_CONFIRM", "OTHER", "GuardCheck");
  }
  const signedBytes = asciiBytes(token.signedText);
  let isSignatureValid: boolean;
  try {
    isSignatureValid =
      signedBytes !== null &&
      context.ed25519.verify(token.signature, signedBytes, signingKey.publicKey);
  } catch {
    isSignatureValid = false;
  }
  if (!isSignatureValid) {
    return outcome(
      unknownSubject,
      "DENY",
      "BAD_SIGNATURE",
      "UNKNOWN_CODE",
      "GuardInvalid",
    );
  }

  // A cached record at the same or a higher version carries more than the
  // token (full name, note, counters); a higher version also replaces the
  // token's window, party size and schedule (the pass was edited).
  const cachedPass = context.lookups.passById(claims.passId);
  const pass =
    cachedPass !== null && cachedPass.version >= claims.version
      ? passFromCache(cachedPass)
      : passFromToken(token);
  return judgePass(
    {
      entryMethod: "QR",
      pass,
      cachedPass,
      presentedVersion: claims.version,
      codeEntered: null,
      tokenKeyId: claims.keyId,
      tokenVersion: claims.version,
      path,
    },
    context,
  );
}

/**
 * Judges a typed six-digit code (section 7.3). A typed code is only as
 * trustworthy as the cache: an unknown code is always Deny, never Allow.
 */
export function verifyCode(
  gateCode: string,
  context: VerifierContext,
): VerificationResult {
  const path = [STEP_PARSE];
  const cachedPass =
    context.lookups.passByGateCode(gateCode) ??
    context.lookups.retiredPassByGateCode(gateCode);
  if (cachedPass === null) {
    const unknownSubject = {
      entryMethod: "CODE" as const,
      pass: null,
      codeEntered: gateCode,
      tokenKeyId: null,
      tokenVersion: null,
      path,
    };
    return context.lookups.isCodeReserved(gateCode)
      ? outcome(unknownSubject, "CHECK", "RESERVED_CODE", "OTHER", "GuardCheck")
      : outcome(
          unknownSubject,
          "DENY",
          "UNKNOWN_CODE",
          "UNKNOWN_CODE",
          "GuardInvalid",
        );
  }
  return judgePass(
    {
      entryMethod: "CODE",
      pass: passFromCache(cachedPass),
      cachedPass,
      presentedVersion: cachedPass.version,
      codeEntered: gateCode,
      tokenKeyId: null,
      tokenVersion: null,
      path,
    },
    context,
  );
}
