import type { Schema } from "@gatepass/api-client";
import {
  type CachedPass,
  type PassTombstone,
  type PassType,
  type StoredSigningKey,
  type TombstoneReason,
  type VerifierLookups,
  isWithinStaffSchedule,
} from "../../domain/verifier/verifier";
import type { VisitCategory } from "../../domain/visits/visitRules";
import {
  type WatchlistEntry,
  normaliseName,
  normalisePlate,
} from "../../domain/watchlist/watchlist";
import type { SqlRow } from "../db/database";
import type { GateReader } from "../db/gateReader";

/**
 * Estates are in Nigeria (Africa/Lagos, UTC+1, no daylight saving); a
 * caller with another estate's offset passes it in.
 */
const ESTATE_UTC_OFFSET_MINUTES = 60;

/**
 * The read side of the gate cache: passes, tombstones, keys, units, the
 * watchlist, visits, rules, the shift log and the outbox. Every read is one
 * indexed statement through a `GateReader`; nothing here imports React
 * Native, so the same reads run under Node.
 */
interface PassRow extends SqlRow {
  id: string;
  v: number;
  type: string;
  status: string;
  unit_id: string;
  unit_label: string;
  guest_name: string | null;
  host_name: string;
  company: string | null;
  party_size: number;
  entry_rule: string;
  valid_from: number;
  valid_until: number;
  gate_code: string;
  gate_tag: string | null;
  note: string | null;
  schedule_role: string | null;
  schedule_day_mask: number | null;
  arrive_from_min: number | null;
  leave_by_min: number | null;
  event_name: string | null;
  event_limit: number | null;
  event_admitted: number | null;
  event_mode: string | null;
  staff_photo_url: string | null;
  entries_used: number;
  created_at: number | null;
  visits_this_month: number | null;
  retired: number;
}

const PASS_COLUMNS = `id, v, type, status, unit_id, unit_label, guest_name,
  host_name, company, party_size, entry_rule, valid_from, valid_until,
  gate_code, gate_tag, note, schedule_role, schedule_day_mask,
  arrive_from_min, leave_by_min, event_name, event_limit, event_admitted,
  event_mode, staff_photo_url, entries_used, created_at, visits_this_month,
  retired`;

function toCachedPass(passRow: PassRow): CachedPass {
  return {
    id: passRow.id,
    version: passRow.v,
    type: passRow.type as PassType,
    status: passRow.status as CachedPass["status"],
    unitId: passRow.unit_id,
    unitLabel: passRow.unit_label,
    guestName: passRow.guest_name,
    hostName: passRow.host_name,
    company: passRow.company,
    partySize: passRow.party_size,
    isSingleEntry: passRow.entry_rule === "SINGLE",
    validFromMilliseconds: passRow.valid_from,
    validUntilMilliseconds: passRow.valid_until,
    gateCode: passRow.gate_code,
    gateTag: passRow.gate_tag,
    note: passRow.note,
    schedule:
      passRow.schedule_day_mask === null ||
      passRow.arrive_from_min === null ||
      passRow.leave_by_min === null
        ? null
        : {
            roleLabel: passRow.schedule_role,
            dayMask: passRow.schedule_day_mask,
            arriveFromMinutes: passRow.arrive_from_min,
            leaveByMinutes: passRow.leave_by_min,
          },
    event:
      passRow.event_limit === null
        ? null
        : {
            name: passRow.event_name,
            guestLimit: passRow.event_limit,
            admitted: passRow.event_admitted ?? 0,
            mode: passRow.event_mode === "GUEST_LIST" ? "GUEST_LIST" : "OPEN_CODE",
          },
    staffPhotoUrl: passRow.staff_photo_url,
    entriesUsed: passRow.entries_used,
    createdAtMilliseconds: passRow.created_at,
    visitsThisMonth: passRow.visits_this_month,
    isRetired: passRow.retired === 1,
  };
}

const RAW_PUBLIC_KEY_BYTE_COUNT = 32;
/** DER header of an Ed25519 `SubjectPublicKeyInfo`; the key is the last 32 bytes. */
const SPKI_PREFIX = [
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00,
];
const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * An Ed25519 public key as the platform may send it: base64 or base64url,
 * with or without padding, the 32 raw bytes or a 44-byte SPKI. `null` for
 * anything else.
 */
export function decodePublicKey(encodedKey: string): Uint8Array | null {
  const standardText = encodedKey
    .trim()
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .replace(/=+$/, "");
  const decodedBytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  for (const character of standardText) {
    const characterValue = BASE64_ALPHABET.indexOf(character);
    if (characterValue < 0) {
      return null;
    }
    bitBuffer = ((bitBuffer << 6) | characterValue) & 0xffffff;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      decodedBytes.push((bitBuffer >> bitCount) & 0xff);
    }
  }
  if (decodedBytes.length === RAW_PUBLIC_KEY_BYTE_COUNT) {
    return Uint8Array.from(decodedBytes);
  }
  if (
    decodedBytes.length === SPKI_PREFIX.length + RAW_PUBLIC_KEY_BYTE_COUNT &&
    SPKI_PREFIX.every((byte, position) => decodedBytes[position] === byte)
  ) {
    return Uint8Array.from(decodedBytes.slice(SPKI_PREFIX.length));
  }
  return null;
}

interface KeyRow extends SqlRow {
  kid: string;
  public_key: string;
  status: string;
  not_before: number;
  not_after: number;
}

interface TombstoneRow extends SqlRow {
  pass_id: string;
  v: number;
  reason: string;
  at: number;
  by_first_name: string | null;
}

interface WatchlistRow extends SqlRow {
  id: string;
  name_or_description: string;
  reason: string;
  action: string;
  expires_at: number | null;
}

function toWatchlistEntry(watchlistRow: WatchlistRow): WatchlistEntry {
  return {
    id: watchlistRow.id,
    nameOrDescription: watchlistRow.name_or_description,
    reason: watchlistRow.reason,
    action: watchlistRow.action === "STOP" ? "STOP" : "WARN",
    expiresAtMilliseconds: watchlistRow.expires_at,
  };
}

interface VisitRow extends SqlRow {
  id: string;
  pass_id: string | null;
  category: string;
  walk_in_purpose: string | null;
  visitor_name: string;
  company: string | null;
  unit_id: string;
  unit_label: string;
  party_size: number;
  plate: string | null;
  id_held: number;
  checked_in_at: number;
  check_in_gate_id: string | null;
  allowed_until: number | null;
  status: string;
  checked_out_at: number | null;
  pending: number;
}

const VISIT_COLUMNS = `id, pass_id, category, walk_in_purpose, visitor_name, company, unit_id,
  unit_label, party_size, plate, id_held, checked_in_at, check_in_gate_id,
  allowed_until, status, checked_out_at, pending`;

/** A visit on the on-site list (88) and the check-out screen (89). */
export interface StoredVisit {
  id: string;
  passId: string | null;
  category: VisitCategory;
  /** What a walk-in came for; `null` for a visit on a pass. */
  walkInPurpose: WalkInPurposeCode | null;
  visitorName: string;
  company: string | null;
  unitId: string;
  unitLabel: string;
  partySize: number;
  plate: string | null;
  isIdHeld: boolean;
  checkedInAtMilliseconds: number;
  checkInGateId: string | null;
  allowedUntilMilliseconds: number | null;
  status: "INSIDE" | "LEFT";
  checkedOutAtMilliseconds: number | null;
  /** This phone still has events of the visit to upload. */
  isPending: boolean;
}

type WalkInPurposeCode = Schema<"GuardWalkInPurpose">;

const WALK_IN_PURPOSES: readonly WalkInPurposeCode[] = [
  "VISITOR",
  "DELIVERY",
  "ARTISAN",
  "DRIVER",
];

/** A purpose this build knows; anything else reads as none. */
function toWalkInPurpose(storedPurpose: string | null): WalkInPurposeCode | null {
  return (
    WALK_IN_PURPOSES.find((knownPurpose) => knownPurpose === storedPurpose) ??
    null
  );
}

function toStoredVisit(visitRow: VisitRow): StoredVisit {
  return {
    id: visitRow.id,
    passId: visitRow.pass_id,
    category: visitRow.category as VisitCategory,
    walkInPurpose: toWalkInPurpose(visitRow.walk_in_purpose),
    visitorName: visitRow.visitor_name,
    company: visitRow.company,
    unitId: visitRow.unit_id,
    unitLabel: visitRow.unit_label,
    partySize: visitRow.party_size,
    plate: visitRow.plate,
    isIdHeld: visitRow.id_held === 1,
    checkedInAtMilliseconds: visitRow.checked_in_at,
    checkInGateId: visitRow.check_in_gate_id,
    allowedUntilMilliseconds: visitRow.allowed_until,
    status: visitRow.status === "LEFT" ? "LEFT" : "INSIDE",
    checkedOutAtMilliseconds: visitRow.checked_out_at,
    isPending: visitRow.pending === 1,
  };
}

export interface StoredUnit {
  id: string;
  label: string;
  isAccessPaused: boolean;
  pauseReasonLabel: string | null;
}

export interface EventGuest {
  position: number;
  name: string;
  plate: string | null;
  partySize: number;
  hasArrived: boolean;
}

/** The estate rules the gate needs offline, with the platform's defaults. */
export interface GateRules {
  deliveryLimitMinutes: number;
  walkInLimitMinutes: number;
  officePhone: string | null;
  officeHoursLabel: string | null;
}

const DEFAULT_DELIVERY_LIMIT_MINUTES = 15;
const DEFAULT_WALK_IN_LIMIT_MINUTES = 120;

export type ShiftLogKind =
  | "SHIFT_STARTED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "WALK_IN_APPROVED"
  | "TURNED_AWAY"
  | "DENIED"
  | "INCIDENT"
  | "SOS"
  | "SHIFT_ENDED"
  | "POST_REVOCATION";

export type ShiftLogFilter = "IN" | "OUT" | "DENIED" | "INCIDENTS";

export interface ShiftLogEntry {
  eventId: string;
  atMilliseconds: number;
  kind: ShiftLogKind;
  filter: ShiftLogFilter | null;
  title: string;
  detail: string | null;
  /** Not on the platform yet: the row shows a small clock. */
  isWaitingToUpload: boolean;
  isRejected: boolean;
}

/** One line of "Waiting to upload" on 94. */
export interface OutboxLine {
  id: string;
  label: string;
  atMilliseconds: number;
  tone: "normal" | "denied" | "rejected";
}

export interface ShiftCounters {
  entries: number;
  exits: number;
  denied: number;
  incidents: number;
  walkIns: number;
}

const NO_COUNTERS: ShiftCounters = {
  entries: 0,
  exits: 0,
  denied: 0,
  incidents: 0,
  walkIns: 0,
};

export function createGateCache(reader: GateReader) {
  function signingKey(keyId: string): StoredSigningKey | null {
    const keyRow =
      reader.first<KeyRow>(
        `SELECT kid, public_key, status, not_before, not_after
         FROM signing_keys WHERE kid = ?`,
        [keyId],
      ) ??
      reader.first<KeyRow>(
        `SELECT kid, public_key, status, not_before, not_after
         FROM device_keys WHERE kid = ?`,
        [keyId],
      );
    if (keyRow === null) {
      return null;
    }
    return {
      keyId: keyRow.kid,
      publicKey: decodePublicKey(keyRow.public_key),
      status:
        keyRow.status === "RETIRED" || keyRow.status === "RETIRING"
          ? keyRow.status
          : "ACTIVE",
      notBeforeMilliseconds: keyRow.not_before,
      notAfterMilliseconds: keyRow.not_after,
    };
  }

  function tombstone(passId: string): PassTombstone | null {
    const tombstoneRow = reader.first<TombstoneRow>(
      `SELECT pass_id, v, reason, at, by_first_name
       FROM tombstones WHERE pass_id = ?`,
      [passId],
    );
    return tombstoneRow === null
      ? null
      : {
          passId: tombstoneRow.pass_id,
          version: tombstoneRow.v,
          reason: tombstoneRow.reason as TombstoneReason,
          atMilliseconds: tombstoneRow.at,
          byFirstName: tombstoneRow.by_first_name,
        };
  }

  function unit(unitId: string): StoredUnit | null {
    const unitRow = reader.first<{
      id: string;
      label: string;
      access_paused: number;
      pause_reason_label: string | null;
    }>(
      "SELECT id, label, access_paused, pause_reason_label FROM units WHERE id = ?",
      [unitId],
    );
    return unitRow === null
      ? null
      : {
          id: unitRow.id,
          label: unitRow.label,
          isAccessPaused: unitRow.access_paused === 1,
          pauseReasonLabel: unitRow.pause_reason_label,
        };
  }

  const lookups: VerifierLookups = {
    signingKey,
    passById(passId) {
      const passRow = reader.first<PassRow>(
        `SELECT ${PASS_COLUMNS} FROM passes WHERE id = ?`,
        [passId],
      );
      return passRow === null ? null : toCachedPass(passRow);
    },
    passByGateCode(gateCode) {
      const passRow = reader.first<PassRow>(
        `SELECT ${PASS_COLUMNS} FROM passes
         WHERE gate_code = ? AND retired = 0
         ORDER BY valid_until DESC LIMIT 1`,
        [gateCode],
      );
      return passRow === null ? null : toCachedPass(passRow);
    },
    retiredPassByGateCode(gateCode) {
      const passRow = reader.first<PassRow>(
        `SELECT passes.* FROM passes
         JOIN tombstones ON tombstones.pass_id = passes.id
         WHERE passes.gate_code = ? AND passes.retired = 1
         ORDER BY tombstones.at DESC LIMIT 1`,
        [gateCode],
      );
      return passRow === null ? null : toCachedPass(passRow);
    },
    tombstone,
    isCodeReserved(gateCode) {
      return (
        reader.first<{ gate_code: string }>(
          "SELECT gate_code FROM reserved_codes WHERE gate_code = ?",
          [gateCode],
        ) !== null
      );
    },
    unit,
    latestVisitForPass(passId) {
      const visitRow = reader.first<{
        checked_in_at: number;
        check_in_gate_id: string | null;
      }>(
        `SELECT checked_in_at, check_in_gate_id FROM visits_inside
         WHERE pass_id = ? ORDER BY checked_in_at DESC LIMIT 1`,
        [passId],
      );
      return visitRow === null
        ? null
        : {
            checkedInAtMilliseconds: visitRow.checked_in_at,
            gateId: visitRow.check_in_gate_id,
          };
    },
    pendingAdmitted(passId) {
      return (
        reader.first<{ admitted: number }>(
          `SELECT COALESCE(SUM(party_size), 0) AS admitted FROM outbox_events
           WHERE pass_id = ? AND type = 'CHECK_IN' AND state = 'PENDING'`,
          [passId],
        )?.admitted ?? 0
      );
    },
    watchlistByName(normalisedName) {
      return reader
        .all<WatchlistRow>(
          `SELECT id, name_or_description, reason, action, expires_at
           FROM watchlist WHERE name_norm = ?`,
          [normalisedName],
        )
        .map(toWatchlistEntry);
    },
  };

  /**
   * "214 valid passes": passes usable right now (SYSTEM_DESIGN section
   * 4.3) — not retired, active, inside their window, the house not paused
   * and, for staff, allowed now by the schedule.
   */
  function countValid(
    nowMilliseconds: number,
    utcOffsetMinutes = ESTATE_UTC_OFFSET_MINUTES,
  ): number {
    const unscheduledCount =
      reader.first<{ passes: number }>(
        `SELECT COUNT(*) AS passes FROM passes
         LEFT JOIN units ON units.id = passes.unit_id
         WHERE passes.retired = 0 AND passes.status = 'ACTIVE'
           AND passes.valid_from <= ? AND passes.valid_until >= ?
           AND COALESCE(units.access_paused, 0) = 0
           AND (passes.schedule_day_mask IS NULL
             OR passes.arrive_from_min IS NULL
             OR passes.leave_by_min IS NULL)`,
        [nowMilliseconds, nowMilliseconds],
      )?.passes ?? 0;
    const scheduledRows = reader.all<{
      schedule_day_mask: number;
      arrive_from_min: number;
      leave_by_min: number;
    }>(
      `SELECT passes.schedule_day_mask, passes.arrive_from_min,
         passes.leave_by_min
       FROM passes
       LEFT JOIN units ON units.id = passes.unit_id
       WHERE passes.retired = 0 AND passes.status = 'ACTIVE'
         AND passes.valid_from <= ? AND passes.valid_until >= ?
         AND COALESCE(units.access_paused, 0) = 0
         AND passes.schedule_day_mask IS NOT NULL
         AND passes.arrive_from_min IS NOT NULL
         AND passes.leave_by_min IS NOT NULL`,
      [nowMilliseconds, nowMilliseconds],
    );
    const scheduledCount = scheduledRows.filter((scheduleRow) =>
      isWithinStaffSchedule(
        {
          roleLabel: null,
          dayMask: scheduleRow.schedule_day_mask,
          arriveFromMinutes: scheduleRow.arrive_from_min,
          leaveByMinutes: scheduleRow.leave_by_min,
        },
        nowMilliseconds,
        utcOffsetMinutes,
      ),
    ).length;
    return unscheduledCount + scheduledCount;
  }

  return {
    lookups,
    unit,

    /** Plate check on "Save plate" (SYSTEM_DESIGN section 8.3). */
    watchlistByPlate(plate: string): WatchlistEntry[] {
      return reader
        .all<WatchlistRow>(
          `SELECT id, name_or_description, reason, action, expires_at
           FROM watchlist WHERE plate_norm = ?`,
          [normalisePlate(plate)],
        )
        .map(toWatchlistEntry);
    },

    /**
     * "312 passes saved on this phone" and the heartbeat's
     * `cachedPassCount`: every pass record that is not retired
     * (SYSTEM_DESIGN section 4.3).
     */
    countSaved(): number {
      return (
        reader.first<{ passes: number }>(
          "SELECT COUNT(*) AS passes FROM passes WHERE retired = 0",
        )?.passes ?? 0
      );
    },

    countValid,
    /** The name the gate screens grew up with; the same count as `countValid`. */
    validPassCount: countValid,

    eventGuests(passId: string): EventGuest[] {
      return reader
        .all<{
          position: number;
          name: string;
          plate: string | null;
          party_size: number;
          arrived: number;
        }>(
          `SELECT position, name, plate, party_size, arrived
           FROM event_guests WHERE pass_id = ? ORDER BY name_norm`,
          [passId],
        )
        .map((guestRow) => ({
          position: guestRow.position,
          name: guestRow.name,
          plate: guestRow.plate,
          partySize: guestRow.party_size,
          hasArrived: guestRow.arrived === 1,
        }));
    },

    /** Everyone inside, oldest check-in first; filtered by name, house or plate. */
    visitsInside(searchText = ""): StoredVisit[] {
      const nameSearch = normaliseName(searchText);
      if (nameSearch === "") {
        return reader
          .all<VisitRow>(
            `SELECT ${VISIT_COLUMNS} FROM visits_inside
             WHERE status = 'INSIDE' ORDER BY checked_in_at`,
          )
          .map(toStoredVisit);
      }
      const escapedSearch = nameSearch.replace(/[\\%_]/g, "\\$&");
      const plateSearch = normalisePlate(searchText).replace(
        /[\\%_]/g,
        "\\$&",
      );
      return reader
        .all<VisitRow>(
          `SELECT ${VISIT_COLUMNS} FROM visits_inside
           WHERE status = 'INSIDE' AND (
             name_norm LIKE ? ESCAPE '\\'
             OR LOWER(unit_label) LIKE ? ESCAPE '\\'
             OR (? <> '' AND plate_norm LIKE ? ESCAPE '\\')
           )
           ORDER BY checked_in_at`,
          [
            `%${escapedSearch}%`,
            `%${escapedSearch}%`,
            plateSearch,
            `%${plateSearch}%`,
          ],
        )
        .map(toStoredVisit);
    },

    insideCount(): number {
      return (
        reader.first<{ inside: number }>(
          "SELECT COUNT(*) AS inside FROM visits_inside WHERE status = 'INSIDE'",
        )?.inside ?? 0
      );
    },

    visitById(visitId: string): StoredVisit | null {
      const visitRow = reader.first<VisitRow>(
        `SELECT ${VISIT_COLUMNS} FROM visits_inside WHERE id = ?`,
        [visitId],
      );
      return visitRow === null ? null : toStoredVisit(visitRow);
    },

    rules(): GateRules {
      const rulesRow = reader.first<{ record_json: string }>(
        "SELECT record_json FROM rules WHERE slot = 1",
      );
      let record: Partial<Schema<"GuardSyncRulesRecord">> = {};
      try {
        record = rulesRow
          ? (JSON.parse(rulesRow.record_json) as typeof record)
          : {};
      } catch {
        record = {};
      }
      return {
        deliveryLimitMinutes:
          record.deliveryLimitMinutes ?? DEFAULT_DELIVERY_LIMIT_MINUTES,
        walkInLimitMinutes:
          record.walkInLimitMinutes ?? DEFAULT_WALK_IN_LIMIT_MINUTES,
        officePhone: record.estate?.officePhone ?? null,
        officeHoursLabel: record.estate?.officeHoursLabel ?? null,
      };
    },

    /** The shift log from `sinceMilliseconds`, newest first. */
    shiftLog(sinceMilliseconds: number): ShiftLogEntry[] {
      return reader
        .all<{
          event_id: string;
          at: number;
          kind: string;
          filter: string | null;
          title: string;
          detail: string | null;
          state: string | null;
        }>(
          `SELECT shift_log.event_id, shift_log.at, shift_log.kind,
             shift_log.filter, shift_log.title, shift_log.detail,
             outbox_events.state
           FROM shift_log
           LEFT JOIN outbox_events
             ON outbox_events.event_id = shift_log.event_id
           WHERE shift_log.at >= ?
           ORDER BY shift_log.at DESC, shift_log.rowid DESC`,
          [sinceMilliseconds],
        )
        .map((logRow) => ({
          eventId: logRow.event_id,
          atMilliseconds: logRow.at,
          kind: logRow.kind as ShiftLogKind,
          filter: logRow.filter as ShiftLogFilter | null,
          title: logRow.title,
          detail: logRow.detail,
          isWaitingToUpload: logRow.state === "PENDING",
          isRejected: logRow.state === "REJECTED",
        }));
    },

    /** Uploads still waiting (events and requests). */
    pendingCount(): number {
      return (
        reader.first<{ pending: number }>(
          `SELECT
             (SELECT COUNT(*) FROM outbox_events WHERE state = 'PENDING') +
             (SELECT COUNT(*) FROM outbox_requests WHERE state = 'PENDING')
             AS pending`,
        )?.pending ?? 0
      );
    },

    /** "Waiting to upload" on 94: waiting and refused items, oldest first. */
    outboxLines(limit: number): OutboxLine[] {
      const eventLines = reader
        .all<{
          event_id: string;
          type: string;
          label: string | null;
          device_time: string;
          state: string;
          device_seq: number;
        }>(
          `SELECT event_id, type, label, device_time, state, device_seq
           FROM outbox_events WHERE state IN ('PENDING', 'REJECTED')
           ORDER BY device_seq LIMIT ?`,
          [limit],
        )
        .map(
          (eventRow): OutboxLine => ({
            id: eventRow.event_id,
            label: eventRow.label ?? eventRow.type,
            atMilliseconds: Date.parse(eventRow.device_time),
            tone:
              eventRow.state === "REJECTED"
                ? "rejected"
                : eventRow.type === "DENIED" ||
                    eventRow.type === "WALK_IN_TURNED_AWAY"
                  ? "denied"
                  : "normal",
          }),
        );
      const requestLines = reader
        .all<{ id: string; label: string; created_at: string; state: string }>(
          `SELECT id, label, created_at, state FROM outbox_requests
           WHERE state IN ('PENDING', 'REJECTED') ORDER BY created_at LIMIT ?`,
          [limit],
        )
        .map(
          (requestRow): OutboxLine => ({
            id: requestRow.id,
            label: requestRow.label,
            atMilliseconds: Date.parse(requestRow.created_at),
            tone: requestRow.state === "REJECTED" ? "rejected" : "normal",
          }),
        );
      return [...eventLines, ...requestLines]
        .sort((first, second) => first.atMilliseconds - second.atMilliseconds)
        .slice(0, limit);
    },

    /** This shift's counters; they change only with the outbox insert. */
    shiftCounters(): ShiftCounters {
      const counterRow = reader.first<{
        entries: number;
        exits: number;
        denied: number;
        incidents: number;
        walk_ins: number;
      }>(
        `SELECT entries, exits, denied, incidents, walk_ins
         FROM guard_session WHERE slot = 1`,
      );
      return counterRow === null
        ? NO_COUNTERS
        : {
            entries: counterRow.entries,
            exits: counterRow.exits,
            denied: counterRow.denied,
            incidents: counterRow.incidents,
            walkIns: counterRow.walk_ins,
          };
    },
  };
}

export type GateCache = ReturnType<typeof createGateCache>;
