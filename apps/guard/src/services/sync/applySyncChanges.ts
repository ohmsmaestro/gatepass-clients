import type { Schema } from "@gatepass/api-client";
import type { DatabaseTransaction } from "../../data/db/database";
import {
  normaliseName,
  normalisePlate,
} from "../../domain/watchlist/watchlist";

/**
 * Applies `GET /guard/sync` changes to the local tables (SYSTEM_DESIGN
 * section 6.2 and 6.4). Only SQL through the transaction it is given and no
 * React Native imports, so the same code runs under Node.
 *
 * Rules that are not plain upserts:
 * - a tombstone marks its pass `retired = 1` and the pass row stays;
 * - a pass `DELETE` removes the row only when the pass has no tombstone;
 * - a visit this phone still has events to upload for (`pending = 1`)
 *   keeps its local status;
 * - a collection or operation this build does not know is ignored.
 */
export type SyncChange = Schema<"GuardSyncChange">;

/** The guard list is stored by its own repository (sign-in owns those tables). */
export interface GuardDirectoryApplier {
  applyGuardUpsert(
    transaction: DatabaseTransaction,
    record: Schema<"GuardSyncGuardRecord">,
  ): Promise<void>;
  applyGuardDelete(transaction: DatabaseTransaction, id: string): Promise<void>;
  applyRosterUpsert(
    transaction: DatabaseTransaction,
    record: Schema<"GuardRosterShift">,
  ): Promise<void>;
  applyRosterDelete(
    transaction: DatabaseTransaction,
    id: string,
  ): Promise<void>;
  applyHandoverUpsert(
    transaction: DatabaseTransaction,
    record: Schema<"GuardSyncHandoverRecord">,
  ): Promise<void>;
  applyHandoverDelete(
    transaction: DatabaseTransaction,
    id: string,
  ): Promise<void>;
}

type DeletedRecord = Schema<"GuardSyncDeletedRecord">;

function toMilliseconds(timestamp: string | null | undefined): number | null {
  if (timestamp === null || timestamp === undefined) {
    return null;
  }
  const milliseconds = Date.parse(timestamp);
  return Number.isNaN(milliseconds) ? null : milliseconds;
}

/** "08:30" → 510. */
export function minutesFromClockText(clockText: string): number {
  const [hours, minutes] = clockText.split(":");
  return Number(hours ?? 0) * 60 + Number(minutes ?? 0);
}

/**
 * ISO weekdays (1 = Monday … 7 = Sunday) → the token's day mask (bit 0 =
 * Sunday … bit 6 = Saturday), so the cache and the token are judged alike.
 */
export function dayMaskFromIsoWeekdays(isoWeekdays: readonly number[]): number {
  let dayMask = 0;
  for (const isoWeekday of isoWeekdays) {
    dayMask |= 1 << (isoWeekday % 7);
  }
  return dayMask;
}

async function applyPassUpsert(
  transaction: DatabaseTransaction,
  pass: Schema<"GuardSyncPassRecord">,
): Promise<void> {
  const tombstoneRows = await transaction.query<{ v: number }>(
    "SELECT v FROM tombstones WHERE pass_id = ?",
    [pass.id],
  );
  const tombstoneVersion = tombstoneRows[0]?.v ?? null;
  const isRetired = tombstoneVersion !== null && tombstoneVersion >= pass.v;
  await transaction.execute(
    `INSERT OR REPLACE INTO passes (id, v, type, status, unit_id, unit_label,
       guest_name, name_norm, host_name, company, party_size, entry_rule,
       valid_from, valid_until, gate_code, gate_tag, note, schedule_role,
       schedule_day_mask, arrive_from_min, leave_by_min, event_name,
       event_limit, event_admitted, event_mode, staff_photo_url, entries_used,
       origin, created_at, visits_this_month, retired)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
       ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      pass.id,
      pass.v,
      pass.type,
      pass.status,
      pass.unitId,
      pass.unitLabel,
      pass.guestName ?? null,
      pass.guestName ? normaliseName(pass.guestName) : null,
      pass.hostName,
      pass.company ?? null,
      pass.partySize,
      pass.entryRule,
      toMilliseconds(pass.validFrom) ?? 0,
      toMilliseconds(pass.validUntil) ?? 0,
      pass.gateCode,
      pass.gateTag ?? null,
      pass.note ?? null,
      pass.schedule?.roleLabel ?? null,
      pass.schedule ? dayMaskFromIsoWeekdays(pass.schedule.daysOfWeek) : null,
      pass.schedule ? minutesFromClockText(pass.schedule.arriveFrom) : null,
      pass.schedule ? minutesFromClockText(pass.schedule.leaveBy) : null,
      pass.event?.name ?? null,
      pass.event?.guestLimit ?? null,
      pass.event?.admitted ?? null,
      pass.event?.mode ?? null,
      pass.staffPhotoUrl ?? null,
      pass.entriesUsed,
      pass.origin,
      toMilliseconds(pass.createdAt),
      pass.visitsThisMonth ?? null,
      isRetired ? 1 : 0,
    ],
  );
  await transaction.execute("DELETE FROM event_guests WHERE pass_id = ?", [
    pass.id,
  ]);
  const guests = pass.event?.guests ?? [];
  for (const [listPosition, guest] of guests.entries()) {
    await transaction.execute(
      `INSERT OR REPLACE INTO event_guests (pass_id, position, name,
         name_norm, plate, party_size, arrived)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        pass.id,
        guest.idx ?? listPosition,
        guest.name,
        normaliseName(guest.name),
        guest.plate ?? null,
        guest.partySize,
        guest.arrived ? 1 : 0,
      ],
    );
  }
}

async function applyPassDelete(
  transaction: DatabaseTransaction,
  passId: string,
): Promise<void> {
  // With a tombstone the row stays, so the typed code still explains itself.
  await transaction.execute(
    `DELETE FROM passes WHERE id = ?
       AND NOT EXISTS (SELECT 1 FROM tombstones WHERE pass_id = ?)`,
    [passId, passId],
  );
  await transaction.execute(
    `DELETE FROM event_guests WHERE pass_id = ?
       AND NOT EXISTS (SELECT 1 FROM passes WHERE id = ?)`,
    [passId, passId],
  );
}

async function applyTombstoneUpsert(
  transaction: DatabaseTransaction,
  tombstone: Schema<"GuardSyncTombstoneRecord">,
): Promise<void> {
  await transaction.execute(
    `INSERT INTO tombstones (pass_id, v, reason, at, by_first_name)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (pass_id) DO UPDATE SET
       v = excluded.v, reason = excluded.reason, at = excluded.at,
       by_first_name = excluded.by_first_name
     WHERE excluded.v >= tombstones.v`,
    [
      tombstone.passId,
      tombstone.v,
      tombstone.reason,
      toMilliseconds(tombstone.at) ?? 0,
      tombstone.byFirstName ?? null,
    ],
  );
  await transaction.execute(
    "UPDATE passes SET retired = 1 WHERE id = ? AND v <= ?",
    [tombstone.passId, tombstone.v],
  );
}

async function applyVisitUpsert(
  transaction: DatabaseTransaction,
  visit: Schema<"GuardSyncVisitRecord">,
): Promise<void> {
  const values = [
    visit.passId ?? null,
    visit.walkInRequestId ?? null,
    visit.category,
    visit.walkInPurpose ?? null,
    visit.visitorName,
    normaliseName(visit.visitorName),
    visit.company ?? null,
    visit.unitId,
    visit.unitLabel,
    visit.partySize,
    visit.plate ?? null,
    visit.plate ? normalisePlate(visit.plate) : null,
    visit.idHeld ? 1 : 0,
    toMilliseconds(visit.checkedInAt) ?? 0,
    visit.checkInGateId ?? null,
    toMilliseconds(visit.allowedUntil),
  ];
  // The descriptive columns and the server's `allowedUntil` always win; the
  // status of a visit with unsent events of this phone is the phone's.
  await transaction.execute(
    `INSERT INTO visits_inside (id, pass_id, walk_in_request_id, category,
       walk_in_purpose, visitor_name, name_norm, company, unit_id, unit_label,
       party_size, plate, plate_norm, id_held, checked_in_at,
       check_in_gate_id, allowed_until, status, checked_out_at, pending)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
     ON CONFLICT (id) DO UPDATE SET
       pass_id = excluded.pass_id,
       walk_in_request_id = excluded.walk_in_request_id,
       category = excluded.category,
       walk_in_purpose = COALESCE(excluded.walk_in_purpose,
         visits_inside.walk_in_purpose),
       visitor_name = excluded.visitor_name,
       name_norm = excluded.name_norm,
       company = excluded.company,
       unit_id = excluded.unit_id,
       unit_label = excluded.unit_label,
       party_size = excluded.party_size,
       plate = excluded.plate,
       plate_norm = excluded.plate_norm,
       check_in_gate_id = excluded.check_in_gate_id,
       allowed_until = excluded.allowed_until,
       checked_in_at = excluded.checked_in_at,
       id_held = CASE WHEN visits_inside.pending = 1
         THEN visits_inside.id_held ELSE excluded.id_held END,
       status = CASE WHEN visits_inside.pending = 1
         THEN visits_inside.status ELSE excluded.status END,
       checked_out_at = CASE WHEN visits_inside.pending = 1
         THEN visits_inside.checked_out_at ELSE excluded.checked_out_at END`,
    [
      visit.id,
      ...values,
      visit.status,
      toMilliseconds(visit.checkedOutAt),
    ],
  );
}

async function applyKeyUpsert(
  transaction: DatabaseTransaction,
  keyTable: "signing_keys" | "device_keys",
  key: Schema<"GuardSigningKey">,
): Promise<void> {
  await transaction.execute(
    `INSERT OR REPLACE INTO ${keyTable} (kid, public_key, status, not_before,
       not_after)
     VALUES (?, ?, ?, ?, ?)`,
    [
      key.kid,
      key.publicKey,
      key.status,
      toMilliseconds(key.notBefore) ?? 0,
      toMilliseconds(key.notAfter) ?? Number.MAX_SAFE_INTEGER,
    ],
  );
}

async function applyUpsert(
  transaction: DatabaseTransaction,
  change: SyncChange,
  directory: GuardDirectoryApplier | null,
): Promise<void> {
  switch (change.collection) {
    case "passes":
      return applyPassUpsert(
        transaction,
        change.record as Schema<"GuardSyncPassRecord">,
      );
    case "tombstones":
      return applyTombstoneUpsert(
        transaction,
        change.record as Schema<"GuardSyncTombstoneRecord">,
      );
    case "reservedCodes": {
      const reservedCode = change.record as Schema<"GuardSyncReservedCodeRecord">;
      await transaction.execute(
        `INSERT OR REPLACE INTO reserved_codes (gate_code, unit_id, device_kid)
         VALUES (?, ?, ?)`,
        [reservedCode.gateCode, reservedCode.unitId, reservedCode.deviceKid],
      );
      return;
    }
    case "keys":
      return applyKeyUpsert(
        transaction,
        "signing_keys",
        change.record as Schema<"GuardSigningKey">,
      );
    case "deviceKeys":
      return applyKeyUpsert(
        transaction,
        "device_keys",
        change.record as Schema<"GuardSigningKey">,
      );
    case "units": {
      const unit = change.record as Schema<"GuardSyncUnitRecord">;
      await transaction.execute(
        `INSERT OR REPLACE INTO units (id, label, label_norm, street,
           residents_label, approvers_json, others_json, dial_code,
           access_paused, pause_reason_label)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          unit.id,
          unit.label,
          normaliseName(unit.label),
          unit.street ?? null,
          unit.residentsLabel,
          JSON.stringify(unit.approvers ?? []),
          JSON.stringify(unit.others ?? []),
          unit.dialCode,
          unit.accessPaused ? 1 : 0,
          unit.pauseReasonLabel ?? null,
        ],
      );
      return;
    }
    case "watchlist": {
      const entry = change.record as Schema<"GuardSyncWatchlistRecord">;
      await transaction.execute(
        `INSERT OR REPLACE INTO watchlist (id, name_or_description, name_norm,
           phone_hash, plate_norm, reason, action, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          entry.id,
          entry.nameOrDescription,
          normaliseName(entry.nameOrDescription),
          entry.phoneHash ?? null,
          entry.plateNormalised ?? null,
          entry.reason,
          entry.action,
          toMilliseconds(entry.expiresAt),
        ],
      );
      return;
    }
    case "visitsInside":
      return applyVisitUpsert(
        transaction,
        change.record as Schema<"GuardSyncVisitRecord">,
      );
    case "rules":
      await transaction.execute(
        "INSERT OR REPLACE INTO rules (slot, record_json) VALUES (1, ?)",
        [JSON.stringify(change.record)],
      );
      return;
    case "announcements": {
      const announcement = change.record as Schema<"GuardAnnouncement">;
      await transaction.execute(
        `INSERT OR REPLACE INTO announcements (id, title, body, category,
           pin_until, sent_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          announcement.id,
          announcement.title,
          announcement.body,
          announcement.category ?? "GENERAL",
          announcement.pinUntil ?? null,
          announcement.sentAt ?? "",
        ],
      );
      return;
    }
    case "guards":
      return directory?.applyGuardUpsert(
        transaction,
        change.record as Schema<"GuardSyncGuardRecord">,
      );
    case "roster":
      return directory?.applyRosterUpsert(
        transaction,
        change.record as Schema<"GuardRosterShift">,
      );
    case "handover":
      return directory?.applyHandoverUpsert(
        transaction,
        change.record as Schema<"GuardSyncHandoverRecord">,
      );
    default:
      return;
  }
}

async function applyDelete(
  transaction: DatabaseTransaction,
  change: SyncChange,
  directory: GuardDirectoryApplier | null,
): Promise<void> {
  const deleted = change.record as DeletedRecord;
  const recordId = typeof deleted.id === "string" ? deleted.id : null;
  switch (change.collection) {
    case "passes": {
      const passId = recordId ?? deleted.passId ?? null;
      if (passId !== null) {
        await applyPassDelete(transaction, passId);
      }
      return;
    }
    case "tombstones": {
      // Tombstones age out after 30 days; the pass row goes with them.
      const passId = deleted.passId ?? recordId;
      if (passId !== null) {
        await transaction.execute("DELETE FROM tombstones WHERE pass_id = ?", [
          passId,
        ]);
        await transaction.execute(
          "DELETE FROM passes WHERE id = ? AND retired = 1",
          [passId],
        );
        await transaction.execute(
          `DELETE FROM event_guests WHERE pass_id = ?
             AND NOT EXISTS (SELECT 1 FROM passes WHERE id = ?)`,
          [passId, passId],
        );
      }
      return;
    }
    case "reservedCodes":
      if (deleted.gateCode) {
        await transaction.execute(
          "DELETE FROM reserved_codes WHERE gate_code = ?",
          [deleted.gateCode],
        );
      }
      return;
    case "keys":
    case "deviceKeys": {
      const keyId = deleted.kid ?? recordId;
      if (keyId !== null) {
        await transaction.execute(
          `DELETE FROM ${
            change.collection === "keys" ? "signing_keys" : "device_keys"
          } WHERE kid = ?`,
          [keyId],
        );
      }
      return;
    }
    case "units":
    case "watchlist":
    case "announcements":
      if (recordId !== null) {
        await transaction.execute(
          `DELETE FROM ${change.collection} WHERE id = ?`,
          [recordId],
        );
      }
      return;
    case "visitsInside":
      if (recordId !== null) {
        await transaction.execute(
          "DELETE FROM visits_inside WHERE id = ? AND pending = 0",
          [recordId],
        );
      }
      return;
    case "rules":
      await transaction.execute("DELETE FROM rules");
      return;
    case "guards":
      if (recordId !== null) {
        await directory?.applyGuardDelete(transaction, recordId);
      }
      return;
    case "roster":
      if (recordId !== null) {
        await directory?.applyRosterDelete(transaction, recordId);
      }
      return;
    case "handover":
      if (recordId !== null) {
        await directory?.applyHandoverDelete(transaction, recordId);
      }
      return;
    default:
      return;
  }
}

/** Applies one change; unknown collections and operations are ignored. */
export async function applySyncChange(
  transaction: DatabaseTransaction,
  change: SyncChange,
  directory: GuardDirectoryApplier | null = null,
): Promise<void> {
  if (change.op === "UPSERT") {
    await applyUpsert(transaction, change, directory);
  } else if (change.op === "DELETE") {
    await applyDelete(transaction, change, directory);
  }
}

/**
 * Empties the synced tables for a full resync. Device-origin rows stay:
 * the outbox, the shift log, the session, and visits with unsent events.
 * The guard list is not emptied here: `GET /guard/guards` replaces it.
 */
export async function clearSyncedTables(
  transaction: DatabaseTransaction,
): Promise<void> {
  for (const table of [
    "passes",
    "event_guests",
    "tombstones",
    "reserved_codes",
    "signing_keys",
    "device_keys",
    "units",
    "watchlist",
    "rules",
    "announcements",
    "roster",
    "handover",
  ]) {
    await transaction.execute(`DELETE FROM ${table}`);
  }
  await transaction.execute("DELETE FROM visits_inside WHERE pending = 0");
  // PIN verifiers travel in the `guards` collection of the snapshot.
  await transaction.execute("UPDATE guards SET pin_verifier = NULL");
}

/** One page of a full resync, kept aside until the snapshot is complete. */
export async function stageSyncChanges(
  transaction: DatabaseTransaction,
  changes: readonly SyncChange[],
): Promise<void> {
  for (const change of changes) {
    await transaction.execute(
      "INSERT INTO sync_staging (change_json) VALUES (?)",
      [JSON.stringify(change)],
    );
  }
}

export async function discardStagedChanges(
  transaction: DatabaseTransaction,
): Promise<void> {
  await transaction.execute("DELETE FROM sync_staging");
}

/**
 * The swap of a full resync: in the caller's single transaction the synced
 * tables are emptied and the staged snapshot is applied in the order it
 * arrived, so a reader sees the old cache or the new one, never half.
 */
export async function swapInStagedSnapshot(
  transaction: DatabaseTransaction,
  directory: GuardDirectoryApplier | null = null,
): Promise<number> {
  await clearSyncedTables(transaction);
  const stagedRows = await transaction.query<{ change_json: string }>(
    "SELECT change_json FROM sync_staging ORDER BY position",
  );
  for (const stagedRow of stagedRows) {
    await applySyncChange(
      transaction,
      JSON.parse(stagedRow.change_json) as SyncChange,
      directory,
    );
  }
  await discardStagedChanges(transaction);
  return stagedRows.length;
}
