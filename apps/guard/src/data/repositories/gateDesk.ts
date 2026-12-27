import type { Schema } from "@gatepass/api-client";
import type {
  WalkInIdType,
  WalkInPurpose,
} from "../../domain/walkin/walkInFlow";
import {
  type WatchlistEntry,
  normaliseName,
} from "../../domain/watchlist/watchlist";
import type { DatabaseTransaction, SqlRow } from "../db/database";
import type { GateReader } from "../db/gateReader";

/**
 * Reads and writes of the device-origin tables behind the walk-in, capture,
 * timer and emergency flows (migration 3), and the reads of the synced
 * tables those flows need: unit search, the watchlist list, announcements
 * and the estate's visitor rules. No React Native imports: reads go through
 * a `GateReader`, writes through the caller's transaction.
 */

/** Someone of a household, as `units.approvers_json` and `others_json` hold them. */
export interface HouseholdMember {
  /** Sent back as `memberRef` on `POST /guard/calls`; `null` for someone who cannot approve. */
  ref: string | null;
  /** The person's own first name, for sentences ("We call Adaeze"). */
  firstName: string;
  /** The name the guard sees for the person ("Adaeze O."). */
  displayName: string;
  relationship: string;
  canApprove: boolean;
}

/** A unit with its household, for the walk-in form and the no-answer screen. */
export interface UnitHousehold {
  id: string;
  label: string;
  residentsLabel: string;
  dialCode: string;
  isAccessPaused: boolean;
  pauseReasonLabel: string | null;
  approvers: HouseholdMember[];
  others: HouseholdMember[];
}

interface UnitRow extends SqlRow {
  id: string;
  label: string;
  residents_label: string;
  approvers_json: string;
  others_json: string;
  dial_code: string;
  access_paused: number;
  pause_reason_label: string | null;
}

const UNIT_COLUMNS = `id, label, residents_label, approvers_json, others_json,
  dial_code, access_paused, pause_reason_label`;

function parseList<Item>(text: string | null): Item[] {
  if (text === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed) ? (parsed as Item[]) : [];
  } catch {
    return [];
  }
}

function toUnitHousehold(unitRow: UnitRow): UnitHousehold {
  return {
    id: unitRow.id,
    label: unitRow.label,
    residentsLabel: unitRow.residents_label,
    dialCode: unitRow.dial_code,
    isAccessPaused: unitRow.access_paused === 1,
    pauseReasonLabel: unitRow.pause_reason_label,
    approvers: parseList<Schema<"GuardUnitApprover">>(
      unitRow.approvers_json,
    ).map((approver) => ({
      ref: approver.ref,
      firstName: approver.firstName,
      displayName: approver.guardDisplayName ?? approver.firstName,
      relationship: approver.relationship,
      canApprove: true,
    })),
    others: parseList<Schema<"GuardUnitOther">>(unitRow.others_json).map(
      (other) => ({
        ref: null,
        firstName: other.firstName,
        displayName: other.guardDisplayName ?? other.firstName,
        relationship: other.relationship,
        canApprove: false,
      }),
    ),
  };
}

/** The estate's visitor rules the walk-in form needs, with safe defaults. */
export interface VisitorRules {
  shouldAskResident: boolean;
  isPhotoRequired: boolean;
  isIdRequired: boolean;
  acceptedIdTypes: WalkInIdType[];
  quietFrom: string | null;
  quietTo: string | null;
  walkInLimitMinutes: number;
  bridgeNumber: string | null;
  sosSmsNumber: string | null;
  officePhone: string | null;
  officeHoursLabel: string | null;
}

const DEFAULT_WALK_IN_LIMIT_MINUTES = 120;

export type MediaKind =
  "GATE_PHOTO" | "ID_PHOTO" | "PLATE_PHOTO" | "INCIDENT_PHOTO" | "VOICE_NOTE";

export type MediaState = "LOCAL" | "UPLOADING" | "UPLOADED" | "PURGED";

export interface StoredMedia {
  id: string;
  kind: MediaKind;
  localPath: string;
  contentType: string;
  sizeBytes: number | null;
  capturedAtMilliseconds: number;
  deleteOnMilliseconds: number;
  ownerKind: "EVENT" | "REQUEST" | "WALK_IN" | null;
  ownerId: string | null;
  fileId: string | null;
  state: MediaState;
}

interface MediaRow extends SqlRow {
  id: string;
  kind: string;
  local_path: string;
  content_type: string;
  size_bytes: number | null;
  captured_at: number;
  delete_on: number;
  owner_kind: string | null;
  owner_id: string | null;
  file_id: string | null;
  state: string;
}

const MEDIA_COLUMNS = `id, kind, local_path, content_type, size_bytes,
  captured_at, delete_on, owner_kind, owner_id, file_id, state`;

function toStoredMedia(mediaRow: MediaRow): StoredMedia {
  return {
    id: mediaRow.id,
    kind: mediaRow.kind as MediaKind,
    localPath: mediaRow.local_path,
    contentType: mediaRow.content_type,
    sizeBytes: mediaRow.size_bytes,
    capturedAtMilliseconds: mediaRow.captured_at,
    deleteOnMilliseconds: mediaRow.delete_on,
    ownerKind: mediaRow.owner_kind as StoredMedia["ownerKind"],
    ownerId: mediaRow.owner_id,
    fileId: mediaRow.file_id,
    state: mediaRow.state as MediaState,
  };
}

/** `DRAFT` is the form before it is sent; the rest is `GuardWalkInStatus`. */
export type StoredWalkInStatus = "DRAFT" | Schema<"GuardWalkInStatus">;

export interface StoredWalkIn {
  id: string;
  serverId: string | null;
  unitId: string | null;
  unitLabel: string | null;
  hostFirstName: string | null;
  visitorName: string;
  purpose: WalkInPurpose | null;
  idType: WalkInIdType | null;
  photoMediaId: string | null;
  status: StoredWalkInStatus;
  requestedAtMilliseconds: number | null;
  callAtMilliseconds: number | null;
  householdAtMilliseconds: number | null;
  expiresAtMilliseconds: number | null;
  decidedByFirstName: string | null;
  decidedVia: "APP" | "IVR" | "MASKED_CALL" | null;
  denyReason: string | null;
  isOffline: boolean;
}

interface WalkInRow extends SqlRow {
  id: string;
  server_id: string | null;
  unit_id: string | null;
  unit_label: string | null;
  host_first_name: string | null;
  visitor_name: string;
  purpose: string | null;
  id_type: string | null;
  photo_media_id: string | null;
  status: string;
  requested_at: number | null;
  call_at: number | null;
  household_at: number | null;
  expires_at: number | null;
  decided_by_first_name: string | null;
  decided_via: string | null;
  deny_reason: string | null;
  offline: number;
}

const WALK_IN_COLUMNS = `id, server_id, unit_id, unit_label, host_first_name,
  visitor_name, purpose, id_type, photo_media_id, status, requested_at,
  call_at, household_at, expires_at, decided_by_first_name, decided_via,
  deny_reason, offline`;

function toStoredWalkIn(walkInRow: WalkInRow): StoredWalkIn {
  return {
    id: walkInRow.id,
    serverId: walkInRow.server_id,
    unitId: walkInRow.unit_id,
    unitLabel: walkInRow.unit_label,
    hostFirstName: walkInRow.host_first_name,
    visitorName: walkInRow.visitor_name,
    purpose: walkInRow.purpose as WalkInPurpose | null,
    idType: walkInRow.id_type as WalkInIdType | null,
    photoMediaId: walkInRow.photo_media_id,
    status: walkInRow.status as StoredWalkInStatus,
    requestedAtMilliseconds: walkInRow.requested_at,
    callAtMilliseconds: walkInRow.call_at,
    householdAtMilliseconds: walkInRow.household_at,
    expiresAtMilliseconds: walkInRow.expires_at,
    decidedByFirstName: walkInRow.decided_by_first_name,
    decidedVia: walkInRow.decided_via as StoredWalkIn["decidedVia"],
    denyReason: walkInRow.deny_reason,
    isOffline: walkInRow.offline === 1,
  };
}

export type SosState =
  "SENDING" | "SENT_DATA" | "SENT_SMS" | "FAILED" | "CANCELLED" | "CLOSED";

export type SosType = Schema<"GuardSosType">;

export interface SosRecipient {
  name: string;
  role: string;
  delivered: boolean;
  seen: boolean;
  response: "NONE" | "ON_THE_WAY" | "ARRIVED";
  note: string | null;
}

export interface StoredSosAlert {
  /** The `Idempotency-Key` of the alert; for an incoming alert, the incident id. */
  id: string;
  direction: "OUTGOING" | "INCOMING";
  incidentId: string | null;
  reference: string | null;
  type: SosType;
  guardId: string | null;
  holdMilliseconds: number;
  raisedAtMilliseconds: number;
  state: SosState;
  gateName: string | null;
  raisedByFirstName: string | null;
  recipients: SosRecipient[];
}

interface SosRow extends SqlRow {
  id: string;
  direction: string;
  incident_id: string | null;
  reference: string | null;
  type: string;
  guard_id: string | null;
  hold_ms: number;
  raised_at: number;
  state: string;
  gate_name: string | null;
  raised_by_first_name: string | null;
  recipients_json: string;
}

const SOS_COLUMNS = `id, direction, incident_id, reference, type, guard_id,
  hold_ms, raised_at, state, gate_name, raised_by_first_name, recipients_json`;

function toStoredSosAlert(sosRow: SosRow): StoredSosAlert {
  return {
    id: sosRow.id,
    direction: sosRow.direction === "INCOMING" ? "INCOMING" : "OUTGOING",
    incidentId: sosRow.incident_id,
    reference: sosRow.reference,
    type: sosRow.type as SosType,
    guardId: sosRow.guard_id,
    holdMilliseconds: sosRow.hold_ms,
    raisedAtMilliseconds: sosRow.raised_at,
    state: sosRow.state as SosState,
    gateName: sosRow.gate_name,
    raisedByFirstName: sosRow.raised_by_first_name,
    recipients: parseList<Partial<SosRecipient>>(sosRow.recipients_json).map(
      (recipient) => ({
        name: recipient.name ?? "",
        role: recipient.role ?? "",
        delivered: recipient.delivered === true,
        seen: recipient.seen === true,
        response: recipient.response ?? "NONE",
        note: recipient.note ?? null,
      }),
    ),
  };
}

export interface StoredAnnouncement {
  id: string;
  title: string;
  body: string;
  category: string;
  sentAt: string;
}

export interface StoredTimer {
  id: string;
  kind: "DELIVERY" | "OVERSTAY";
  visitId: string;
  firesAtMilliseconds: number;
  hasFired: boolean;
  notificationId: string | null;
}

const UNIT_SEARCH_LIMIT = 8;
const ACTIVE_SOS_STATES = "'SENDING', 'SENT_DATA', 'SENT_SMS', 'FAILED'";

export function createGateDesk(reader: GateReader) {
  return {
    /** "Which house?": cached units whose label contains what was typed. */
    searchUnits(searchText: string): UnitHousehold[] {
      const normalisedSearch = normaliseName(searchText);
      if (normalisedSearch === "") {
        return [];
      }
      const escapedSearch = normalisedSearch.replace(/[\\%_]/g, "\\$&");
      return reader
        .all<UnitRow>(
          `SELECT ${UNIT_COLUMNS} FROM units
           WHERE label_norm LIKE ? ESCAPE '\\'
           ORDER BY (label_norm = ?) DESC, LENGTH(label_norm), label_norm
           LIMIT ?`,
          [`%${escapedSearch}%`, normalisedSearch, UNIT_SEARCH_LIMIT],
        )
        .map(toUnitHousehold);
    },

    household(unitId: string): UnitHousehold | null {
      const unitRow = reader.first<UnitRow>(
        `SELECT ${UNIT_COLUMNS} FROM units WHERE id = ?`,
        [unitId],
      );
      return unitRow === null ? null : toUnitHousehold(unitRow);
    },

    visitorRules(): VisitorRules {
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
        // With no rules on the phone the resident is always asked.
        shouldAskResident: record.askResidentForWalkIns ?? true,
        isPhotoRequired: record.photoEveryWalkIn ?? false,
        isIdRequired: record.idRequiredForWalkIns ?? false,
        acceptedIdTypes: record.acceptedIdTypes ?? [],
        quietFrom: record.quietFrom ?? null,
        quietTo: record.quietTo ?? null,
        walkInLimitMinutes:
          record.walkInLimitMinutes ?? DEFAULT_WALK_IN_LIMIT_MINUTES,
        bridgeNumber: record.bridge?.number ?? null,
        sosSmsNumber: record.sos?.smsNumber ?? null,
        officePhone: record.estate?.officePhone ?? null,
        officeHoursLabel: record.estate?.officeHoursLabel ?? null,
      };
    },

    /**
     * The name of the estate gate with this tag ("G2" → "Gate 2"), from the
     * gates the rules record carries; `null` when the phone does not know
     * the gate (no rules yet, or a platform that sends no gates).
     */
    gateNameForTag(gateTag: string): string | null {
      const rulesRow = reader.first<{ record_json: string }>(
        "SELECT record_json FROM rules WHERE slot = 1",
      );
      if (!rulesRow) {
        return null;
      }
      try {
        const record = JSON.parse(rulesRow.record_json) as Partial<
          Schema<"GuardSyncRulesRecord">
        >;
        return (
          record.gates?.find((estateGate) => estateGate.tag === gateTag)
            ?.name ?? null
        );
      } catch {
        return null;
      }
    },

    /** Every watchlist entry on the phone; the caller drops expired ones. */
    watchlistEntries(): WatchlistEntry[] {
      return reader
        .all<{
          id: string;
          name_or_description: string;
          reason: string;
          action: string;
          expires_at: number | null;
        }>(
          `SELECT id, name_or_description, reason, action, expires_at
           FROM watchlist ORDER BY name_norm`,
        )
        .map((watchlistRow) => ({
          id: watchlistRow.id,
          nameOrDescription: watchlistRow.name_or_description,
          reason: watchlistRow.reason,
          action: watchlistRow.action === "STOP" ? "STOP" : "WARN",
          expiresAtMilliseconds: watchlistRow.expires_at,
        }));
    },

    /** Announcements addressed to guards, newest first. */
    announcements(): StoredAnnouncement[] {
      return reader
        .all<{
          id: string;
          title: string;
          body: string;
          category: string;
          sent_at: string;
        }>(
          `SELECT id, title, body, category, sent_at FROM announcements
           ORDER BY sent_at DESC`,
        )
        .map((announcementRow) => ({
          id: announcementRow.id,
          title: announcementRow.title,
          body: announcementRow.body,
          category: announcementRow.category,
          sentAt: announcementRow.sent_at,
        }));
    },

    /** URLs of the staff photos on file, for the prefetcher. */
    staffPhotoUrls(nowMilliseconds: number): string[] {
      return reader
        .all<{ staff_photo_url: string }>(
          `SELECT DISTINCT staff_photo_url FROM passes
           WHERE type = 'STAFF' AND retired = 0 AND staff_photo_url IS NOT NULL
             AND valid_until >= ?`,
          [nowMilliseconds],
        )
        .map((passRow) => passRow.staff_photo_url);
    },

    media(mediaId: string): StoredMedia | null {
      const mediaRow = reader.first<MediaRow>(
        `SELECT ${MEDIA_COLUMNS} FROM media_files WHERE id = ?`,
        [mediaId],
      );
      return mediaRow === null ? null : toStoredMedia(mediaRow);
    },

    /** Files still to upload, oldest first. */
    mediaToUpload(limit: number): StoredMedia[] {
      return reader
        .all<MediaRow>(
          `SELECT ${MEDIA_COLUMNS} FROM media_files
           WHERE state IN ('LOCAL', 'UPLOADING') ORDER BY captured_at LIMIT ?`,
          [limit],
        )
        .map(toStoredMedia);
    },

    pendingMediaCount(): number {
      return (
        reader.first<{ waiting: number }>(
          `SELECT COUNT(*) AS waiting FROM media_files
           WHERE state IN ('LOCAL', 'UPLOADING')`,
        )?.waiting ?? 0
      );
    },

    walkIn(walkInId: string): StoredWalkIn | null {
      const walkInRow = reader.first<WalkInRow>(
        `SELECT ${WALK_IN_COLUMNS} FROM walk_in_requests
         WHERE id = ? OR server_id = ?`,
        [walkInId, walkInId],
      );
      return walkInRow === null ? null : toStoredWalkIn(walkInRow);
    },

    /** The form as it was left, so it survives an app kill (GRD-155). */
    walkInDraft(): StoredWalkIn | null {
      const walkInRow = reader.first<WalkInRow>(
        `SELECT ${WALK_IN_COLUMNS} FROM walk_in_requests
         WHERE status = 'DRAFT' ORDER BY updated_at DESC LIMIT 1`,
      );
      return walkInRow === null ? null : toStoredWalkIn(walkInRow);
    },

    /** Requests the platform has not decided yet: re-polled on reconnect. */
    openWalkIns(): StoredWalkIn[] {
      return reader
        .all<WalkInRow>(
          `SELECT ${WALK_IN_COLUMNS} FROM walk_in_requests
           WHERE status IN ('PENDING', 'CALLING', 'ESCALATED')
             AND server_id IS NOT NULL`,
        )
        .map(toStoredWalkIn);
    },

    /** The alert this phone raised that is still open, if any. */
    activeSosAlert(): StoredSosAlert | null {
      const sosRow = reader.first<SosRow>(
        `SELECT ${SOS_COLUMNS} FROM sos_alerts
         WHERE direction = 'OUTGOING' AND state IN (${ACTIVE_SOS_STATES})
         ORDER BY raised_at DESC LIMIT 1`,
      );
      return sosRow === null ? null : toStoredSosAlert(sosRow);
    },

    sosAlert(alertId: string): StoredSosAlert | null {
      const sosRow = reader.first<SosRow>(
        `SELECT ${SOS_COLUMNS} FROM sos_alerts
         WHERE id = ? OR incident_id = ? ORDER BY raised_at DESC LIMIT 1`,
        [alertId, alertId],
      );
      return sosRow === null ? null : toStoredSosAlert(sosRow);
    },

    /** The newest alert from another gate that has not been dismissed. */
    incomingSosAlert(): StoredSosAlert | null {
      const sosRow = reader.first<SosRow>(
        `SELECT ${SOS_COLUMNS} FROM sos_alerts
         WHERE direction = 'INCOMING' AND state IN (${ACTIVE_SOS_STATES})
         ORDER BY raised_at DESC LIMIT 1`,
      );
      return sosRow === null ? null : toStoredSosAlert(sosRow);
    },

    timers(): StoredTimer[] {
      return reader
        .all<{
          id: string;
          kind: string;
          ref_id: string;
          fires_at_wall: number;
          fired: number;
          notification_id: string | null;
        }>(
          `SELECT id, kind, ref_id, fires_at_wall, fired, notification_id
           FROM timers ORDER BY fires_at_wall`,
        )
        .map((timerRow) => ({
          id: timerRow.id,
          kind: timerRow.kind === "DELIVERY" ? "DELIVERY" : "OVERSTAY",
          visitId: timerRow.ref_id,
          firesAtMilliseconds: timerRow.fires_at_wall,
          hasFired: timerRow.fired === 1,
          notificationId: timerRow.notification_id,
        }));
    },
  };
}

export type GateDesk = ReturnType<typeof createGateDesk>;

export interface NewMedia {
  id: string;
  kind: MediaKind;
  localPath: string;
  contentType: string;
  sizeBytes: number | null;
  capturedAtMilliseconds: number;
  deleteOnMilliseconds: number;
}

export async function insertMedia(
  transaction: DatabaseTransaction,
  media: NewMedia,
): Promise<void> {
  await transaction.execute(
    `INSERT INTO media_files (id, kind, local_path, content_type, size_bytes,
       captured_at, delete_on)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      media.id,
      media.kind,
      media.localPath,
      media.contentType,
      media.sizeBytes,
      media.capturedAtMilliseconds,
      media.deleteOnMilliseconds,
    ],
  );
}

/** Names the gate event, queued request or walk-in a file belongs to. */
export async function attachMedia(
  transaction: DatabaseTransaction,
  mediaId: string,
  ownerKind: "EVENT" | "REQUEST" | "WALK_IN",
  ownerId: string,
): Promise<void> {
  await transaction.execute(
    "UPDATE media_files SET owner_kind = ?, owner_id = ? WHERE id = ?",
    [ownerKind, ownerId, mediaId],
  );
}

export async function setMediaState(
  transaction: DatabaseTransaction,
  mediaId: string,
  state: MediaState,
  fileId: string | null = null,
): Promise<void> {
  await transaction.execute(
    `UPDATE media_files
     SET state = ?, file_id = COALESCE(?, file_id), attempts = attempts + 1
     WHERE id = ?`,
    [state, fileId, mediaId],
  );
}

/** A photo that was retaken, or a draft that was thrown away. */
export async function discardMedia(
  transaction: DatabaseTransaction,
  mediaId: string,
): Promise<void> {
  await transaction.execute(
    "UPDATE media_files SET state = 'PURGED' WHERE id = ? AND state = 'LOCAL'",
    [mediaId],
  );
}

/** "Kept 30 days, then deleted": rows past `delete_on`, uploaded or not. */
export async function purgeExpiredMedia(
  transaction: DatabaseTransaction,
  nowMilliseconds: number,
): Promise<string[]> {
  const expiredRows = await transaction.query<{ local_path: string }>(
    "SELECT local_path FROM media_files WHERE delete_on <= ? AND state <> 'PURGED'",
    [nowMilliseconds],
  );
  await transaction.execute(
    "UPDATE media_files SET state = 'PURGED' WHERE delete_on <= ?",
    [nowMilliseconds],
  );
  // The rows themselves go a day later, once nothing can still point at them.
  await transaction.execute(
    "DELETE FROM media_files WHERE state = 'PURGED' AND delete_on <= ?",
    [nowMilliseconds - 86_400_000],
  );
  return expiredRows.map((expiredRow) => expiredRow.local_path);
}

/**
 * Throws away every walk-in form that was left half filled. Called when
 * the guard signs out and when another guard takes the phone: a form one
 * guard began is not shown to the next. Requests already sent stay.
 */
export async function discardWalkInDrafts(
  transaction: DatabaseTransaction,
): Promise<void> {
  await transaction.execute(
    "DELETE FROM walk_in_requests WHERE status = 'DRAFT'",
  );
}

export interface WalkInFields {
  id: string;
  serverId?: string | null;
  unitId: string | null;
  unitLabel: string | null;
  hostFirstName: string | null;
  visitorName: string;
  purpose: WalkInPurpose | null;
  idType: WalkInIdType | null;
  photoMediaId: string | null;
  status: StoredWalkInStatus;
  requestedAtMilliseconds?: number | null;
  callAtMilliseconds?: number | null;
  householdAtMilliseconds?: number | null;
  expiresAtMilliseconds?: number | null;
  isOffline?: boolean;
  nowMilliseconds: number;
}

export async function saveWalkIn(
  transaction: DatabaseTransaction,
  walkIn: WalkInFields,
): Promise<void> {
  await transaction.execute(
    `INSERT INTO walk_in_requests (id, server_id, unit_id, unit_label,
       host_first_name, visitor_name, purpose, id_type, photo_media_id,
       status, requested_at, call_at, household_at, expires_at, offline,
       updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       server_id = COALESCE(excluded.server_id, walk_in_requests.server_id),
       unit_id = excluded.unit_id,
       unit_label = excluded.unit_label,
       host_first_name = excluded.host_first_name,
       visitor_name = excluded.visitor_name,
       purpose = excluded.purpose,
       id_type = excluded.id_type,
       photo_media_id = excluded.photo_media_id,
       status = excluded.status,
       requested_at = COALESCE(excluded.requested_at, walk_in_requests.requested_at),
       call_at = COALESCE(excluded.call_at, walk_in_requests.call_at),
       household_at = COALESCE(excluded.household_at, walk_in_requests.household_at),
       expires_at = COALESCE(excluded.expires_at, walk_in_requests.expires_at),
       offline = excluded.offline,
       updated_at = excluded.updated_at`,
    [
      walkIn.id,
      walkIn.serverId ?? null,
      walkIn.unitId,
      walkIn.unitLabel,
      walkIn.hostFirstName,
      walkIn.visitorName,
      walkIn.purpose,
      walkIn.idType,
      walkIn.photoMediaId,
      walkIn.status,
      walkIn.requestedAtMilliseconds ?? null,
      walkIn.callAtMilliseconds ?? null,
      walkIn.householdAtMilliseconds ?? null,
      walkIn.expiresAtMilliseconds ?? null,
      walkIn.isOffline === true ? 1 : 0,
      walkIn.nowMilliseconds,
    ],
  );
}

/** What the platform (or the guard, for a voice call) decided. */
export async function setWalkInStatus(
  transaction: DatabaseTransaction,
  walkInId: string,
  change: {
    status: StoredWalkInStatus;
    decidedByFirstName?: string | null;
    decidedVia?: string | null;
    denyReason?: string | null;
    nowMilliseconds: number;
  },
): Promise<void> {
  await transaction.execute(
    `UPDATE walk_in_requests
     SET status = ?,
       decided_by_first_name = COALESCE(?, decided_by_first_name),
       decided_via = COALESCE(?, decided_via),
       deny_reason = COALESCE(?, deny_reason),
       updated_at = ?
     WHERE id = ? OR server_id = ?`,
    [
      change.status,
      change.decidedByFirstName ?? null,
      change.decidedVia ?? null,
      change.denyReason ?? null,
      change.nowMilliseconds,
      walkInId,
      walkInId,
    ],
  );
}

/** Finished walk-ins leave the phone after a day; drafts after an hour. */
export async function pruneWalkIns(
  transaction: DatabaseTransaction,
  nowMilliseconds: number,
): Promise<void> {
  await transaction.execute(
    `DELETE FROM walk_in_requests
     WHERE (status = 'DRAFT' AND updated_at < ?)
        OR (status NOT IN ('DRAFT', 'PENDING', 'CALLING', 'ESCALATED')
            AND updated_at < ?)`,
    [nowMilliseconds - 3_600_000, nowMilliseconds - 86_400_000],
  );
}

export interface NewSosAlert {
  id: string;
  direction: "OUTGOING" | "INCOMING";
  incidentId: string | null;
  reference: string | null;
  type: SosType;
  guardId: string | null;
  holdMilliseconds: number;
  raisedAtMilliseconds: number;
  state: SosState;
  gateName: string | null;
  raisedByFirstName: string | null;
}

export async function insertSosAlert(
  transaction: DatabaseTransaction,
  alert: NewSosAlert,
): Promise<void> {
  await transaction.execute(
    `INSERT OR IGNORE INTO sos_alerts (id, direction, incident_id, reference,
       type, guard_id, hold_ms, raised_at, state, gate_name,
       raised_by_first_name)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      alert.id,
      alert.direction,
      alert.incidentId,
      alert.reference,
      alert.type,
      alert.guardId,
      alert.holdMilliseconds,
      alert.raisedAtMilliseconds,
      alert.state,
      alert.gateName,
      alert.raisedByFirstName,
    ],
  );
}

/** A final state (`CANCELLED`, `CLOSED`) is never replaced by a live one. */
export async function updateSosAlert(
  transaction: DatabaseTransaction,
  alertId: string,
  change: {
    state?: SosState;
    incidentId?: string | null;
    reference?: string | null;
    recipients?: readonly Partial<SosRecipient>[];
  },
): Promise<void> {
  const isFinal = change.state === "CANCELLED" || change.state === "CLOSED";
  await transaction.execute(
    `UPDATE sos_alerts
     SET state = CASE
           WHEN ? IS NULL THEN state
           WHEN ? = 1 THEN ?
           WHEN state IN ('CANCELLED', 'CLOSED') THEN state
           ELSE ? END,
       incident_id = COALESCE(?, incident_id),
       reference = COALESCE(?, reference),
       recipients_json = COALESCE(?, recipients_json)
     WHERE id = ? OR incident_id = ?`,
    [
      change.state ?? null,
      isFinal ? 1 : 0,
      change.state ?? null,
      change.state ?? null,
      change.incidentId ?? null,
      change.reference ?? null,
      change.recipients === undefined
        ? null
        : JSON.stringify(change.recipients),
      alertId,
      alertId,
    ],
  );
}

/** Replaces the timer plan: one row per visit, fired rows kept as fired. */
export async function replaceTimers(
  transaction: DatabaseTransaction,
  timers: readonly {
    visitId: string;
    kind: "DELIVERY" | "OVERSTAY";
    firesAtMilliseconds: number;
  }[],
): Promise<void> {
  const visitIds = new Set(timers.map((timer) => timer.visitId));
  const existingRows = await transaction.query<{ id: string }>(
    "SELECT id FROM timers",
  );
  for (const existingRow of existingRows) {
    if (!visitIds.has(existingRow.id)) {
      // The visitor left: the timer goes with the visit.
      await transaction.execute("DELETE FROM timers WHERE id = ?", [
        existingRow.id,
      ]);
    }
  }
  for (const timer of timers) {
    await transaction.execute(
      `INSERT INTO timers (id, kind, ref_id, fires_at_wall)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         kind = excluded.kind,
         -- A new limit (the platform's allowed-until) may sound again.
         fired = CASE WHEN timers.fires_at_wall = excluded.fires_at_wall
           THEN timers.fired ELSE 0 END,
         fires_at_wall = excluded.fires_at_wall`,
      [timer.visitId, timer.kind, timer.visitId, timer.firesAtMilliseconds],
    );
  }
}

export async function markTimerFired(
  transaction: DatabaseTransaction,
  visitId: string,
): Promise<void> {
  await transaction.execute("UPDATE timers SET fired = 1 WHERE id = ?", [
    visitId,
  ]);
}

export async function setTimerNotification(
  transaction: DatabaseTransaction,
  visitId: string,
  notificationId: string | null,
): Promise<void> {
  await transaction.execute(
    "UPDATE timers SET notification_id = ? WHERE id = ?",
    [notificationId, visitId],
  );
}
