import {
  type EventOutcome,
  type StoredGateEvent,
} from "../../domain/events/gateEvents";
import type { VisitCategory } from "../../domain/visits/visitRules";
import {
  normaliseName,
  normalisePlate,
} from "../../domain/watchlist/watchlist";
import type { DatabaseTransaction, SqlRow } from "../db/database";
import type { ShiftLogFilter, ShiftLogKind } from "./gateCache";

/**
 * The write side of the gate: outbox rows, visits, counters and the shift
 * log. Every function takes the caller's transaction, so one gate action is
 * one commit (SYSTEM_DESIGN section 6.3). No React Native imports.
 */
export async function nextDeviceSequence(
  transaction: DatabaseTransaction,
): Promise<number> {
  const sequenceRows = await transaction.query<{ value: string }>(
    "SELECT value FROM meta WHERE key = 'device_seq'",
  );
  const nextSequence = Number(sequenceRows[0]?.value ?? 0) + 1;
  await transaction.execute(
    `INSERT INTO meta (key, value) VALUES ('device_seq', ?)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
    [JSON.stringify(nextSequence)],
  );
  return nextSequence;
}

export interface NewGateEvent extends StoredGateEvent {
  /** "Check-in · Kemi Bello": the line on 94 while the event waits. */
  label: string;
  /** People this event let in; counted for an event pass until accepted. */
  partySize: number;
}

export async function insertGateEvent(
  transaction: DatabaseTransaction,
  event: NewGateEvent,
): Promise<void> {
  await transaction.execute(
    `INSERT INTO outbox_events (event_id, device_seq, type, guard_id,
       payload_json, device_time, shift_id, pass_id, visit_id, deny_reason,
       code_entered, was_offline, label, party_size)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      event.eventId,
      event.deviceSequence,
      event.type,
      event.guardId,
      JSON.stringify(event.payload),
      event.deviceTime,
      event.shiftId,
      event.passId,
      event.visitId,
      event.denyReason,
      event.codeEntered,
      event.wasOffline ? 1 : 0,
      event.label,
      event.partySize,
    ],
  );
}

interface EventRow extends SqlRow {
  event_id: string;
  device_seq: number;
  type: string;
  guard_id: string | null;
  payload_json: string;
  device_time: string;
  shift_id: string | null;
  pass_id: string | null;
  visit_id: string | null;
  deny_reason: string | null;
  code_entered: string | null;
  was_offline: number;
}

function parsePayload(payloadJson: string): Record<string, unknown> {
  try {
    const payload: unknown = JSON.parse(payloadJson);
    return payload !== null && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/** The oldest events still to upload, by device sequence. */
export async function pendingGateEvents(
  transaction: DatabaseTransaction,
  limit: number,
): Promise<StoredGateEvent[]> {
  const eventRows = await transaction.query<EventRow>(
    `SELECT event_id, device_seq, type, guard_id, payload_json, device_time,
       shift_id, pass_id, visit_id, deny_reason, code_entered, was_offline
     FROM outbox_events WHERE state = 'PENDING'
     ORDER BY device_seq LIMIT ?`,
    [limit],
  );
  return eventRows.map((eventRow) => ({
    eventId: eventRow.event_id,
    deviceSequence: eventRow.device_seq,
    type: eventRow.type,
    guardId: eventRow.guard_id,
    shiftId: eventRow.shift_id,
    passId: eventRow.pass_id,
    visitId: eventRow.visit_id,
    denyReason: eventRow.deny_reason,
    codeEntered: eventRow.code_entered,
    deviceTime: eventRow.device_time,
    wasOffline: eventRow.was_offline === 1,
    payload: parsePayload(eventRow.payload_json),
  }));
}

export interface ShiftLogRow {
  eventId: string;
  atMilliseconds: number;
  kind: ShiftLogKind;
  filter: ShiftLogFilter | null;
  title: string;
  detail: string | null;
  guardId: string | null;
  visitId: string | null;
  passId: string | null;
}

export async function insertShiftLog(
  transaction: DatabaseTransaction,
  logRow: ShiftLogRow,
): Promise<void> {
  await transaction.execute(
    `INSERT OR REPLACE INTO shift_log (event_id, at, kind, filter, title,
       detail, guard_id, visit_id, pass_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      logRow.eventId,
      logRow.atMilliseconds,
      logRow.kind,
      logRow.filter,
      logRow.title,
      logRow.detail,
      logRow.guardId,
      logRow.visitId,
      logRow.passId,
    ],
  );
}

export type ShiftCounterName =
  "entries" | "exits" | "denied" | "incidents" | "walk_ins";

/** Counters move only inside the transaction of their outbox insert. */
export async function addToShiftCounter(
  transaction: DatabaseTransaction,
  counter: ShiftCounterName,
  amount = 1,
): Promise<void> {
  await transaction.execute(
    `UPDATE guard_session SET ${counter} = ${counter} + ? WHERE slot = 1`,
    [amount],
  );
}

export interface NewVisit {
  id: string;
  passId: string | null;
  category: VisitCategory;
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
}

/** A check-in on this phone: inside at once, `pending` until uploaded. */
export async function insertLocalVisit(
  transaction: DatabaseTransaction,
  visit: NewVisit,
): Promise<void> {
  await transaction.execute(
    `INSERT INTO visits_inside (id, pass_id, category, visitor_name,
       name_norm, company, unit_id, unit_label, party_size, plate, plate_norm,
       id_held, checked_in_at, check_in_gate_id, allowed_until, status,
       pending)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INSIDE', 1)`,
    [
      visit.id,
      visit.passId,
      visit.category,
      visit.visitorName,
      normaliseName(visit.visitorName),
      visit.company,
      visit.unitId,
      visit.unitLabel,
      visit.partySize,
      visit.plate,
      visit.plate ? normalisePlate(visit.plate) : null,
      visit.isIdHeld ? 1 : 0,
      visit.checkedInAtMilliseconds,
      visit.checkInGateId,
      visit.allowedUntilMilliseconds,
    ],
  );
}

export async function markVisitLeft(
  transaction: DatabaseTransaction,
  visitId: string,
  checkedOutAtMilliseconds: number,
): Promise<void> {
  await transaction.execute(
    `UPDATE visits_inside
     SET status = 'LEFT', checked_out_at = ?, id_held = 0, pending = 1
     WHERE id = ?`,
    [checkedOutAtMilliseconds, visitId],
  );
}

export async function addPassEntry(
  transaction: DatabaseTransaction,
  passId: string,
): Promise<void> {
  await transaction.execute(
    "UPDATE passes SET entries_used = entries_used + 1 WHERE id = ?",
    [passId],
  );
}

export async function markEventGuestsArrived(
  transaction: DatabaseTransaction,
  passId: string,
  positions: readonly number[],
): Promise<void> {
  for (const position of positions) {
    await transaction.execute(
      "UPDATE event_guests SET arrived = 1 WHERE pass_id = ? AND position = ?",
      [passId, position],
    );
  }
}

/** What the upload of one batch changed, for the caller to react to. */
export interface OutcomeSummary {
  acceptedCount: number;
  rejectedCount: number;
  retryCount: number;
  /** Event ids the platform flagged as an entry after the pass was cancelled. */
  postRevocationEventIds: string[];
}

/**
 * Records the per-item results of a batch (SYSTEM_DESIGN section 6.3 and
 * 6.4): accepted and duplicate events are done; rejected ones are kept,
 * shown on 94 and never sent again; anything without a result is retried.
 */
export async function applyEventOutcomes(
  transaction: DatabaseTransaction,
  outcomes: readonly EventOutcome[],
): Promise<OutcomeSummary> {
  const summary: OutcomeSummary = {
    acceptedCount: 0,
    rejectedCount: 0,
    retryCount: 0,
    postRevocationEventIds: [],
  };
  for (const eventOutcome of outcomes) {
    if (eventOutcome.status === "RETRY") {
      summary.retryCount += 1;
      await transaction.execute(
        "UPDATE outbox_events SET attempts = attempts + 1 WHERE event_id = ?",
        [eventOutcome.eventId],
      );
      continue;
    }
    await transaction.execute(
      `UPDATE outbox_events
       SET state = ?, result_json = ?, attempts = attempts + 1
       WHERE event_id = ?`,
      [
        eventOutcome.status,
        JSON.stringify(eventOutcome.result),
        eventOutcome.eventId,
      ],
    );
    if (eventOutcome.status === "REJECTED") {
      summary.rejectedCount += 1;
      continue;
    }
    summary.acceptedCount += 1;
    if (eventOutcome.flags.length > 0) {
      await transaction.execute(
        "UPDATE shift_log SET flags_json = ? WHERE event_id = ?",
        [JSON.stringify(eventOutcome.flags), eventOutcome.eventId],
      );
      if (eventOutcome.flags.includes("POST_REVOCATION")) {
        summary.postRevocationEventIds.push(eventOutcome.eventId);
      }
    }
    if (eventOutcome.serverVisitId !== null) {
      await adoptServerVisitId(
        transaction,
        eventOutcome.eventId,
        eventOutcome.serverVisitId,
      );
    }
  }
  // A visit is settled once none of its events is still waiting.
  await transaction.execute(
    `UPDATE visits_inside SET pending = 0
     WHERE pending = 1 AND id NOT IN (
       SELECT visit_id FROM outbox_events
       WHERE state = 'PENDING' AND visit_id IS NOT NULL
     )`,
  );
  return summary;
}

/** The platform's visit id replaces the phone's on the visit and on later events. */
async function adoptServerVisitId(
  transaction: DatabaseTransaction,
  eventId: string,
  serverVisitId: string,
): Promise<void> {
  const eventRows = await transaction.query<{
    type: string;
    visit_id: string | null;
  }>("SELECT type, visit_id FROM outbox_events WHERE event_id = ?", [eventId]);
  const localVisitId = eventRows[0]?.visit_id ?? null;
  if (
    eventRows[0]?.type !== "CHECK_IN" ||
    localVisitId === null ||
    localVisitId === serverVisitId
  ) {
    return;
  }
  const existingRows = await transaction.query<{ id: string }>(
    "SELECT id FROM visits_inside WHERE id = ?",
    [serverVisitId],
  );
  if (existingRows.length > 0) {
    // The pull already brought the platform's row.
    await transaction.execute("DELETE FROM visits_inside WHERE id = ?", [
      localVisitId,
    ]);
  } else {
    await transaction.execute("UPDATE visits_inside SET id = ? WHERE id = ?", [
      serverVisitId,
      localVisitId,
    ]);
  }
  await transaction.execute(
    "UPDATE outbox_events SET visit_id = ? WHERE visit_id = ?",
    [serverVisitId, localVisitId],
  );
  await transaction.execute(
    "UPDATE shift_log SET visit_id = ? WHERE visit_id = ?",
    [serverVisitId, localVisitId],
  );
}

const MILLISECONDS_PER_DAY = 86_400_000;

/**
 * Housekeeping after a cycle: uploaded outbox rows go after 24 hours, the
 * shift log after 7 days, settled visits that left after 24 hours.
 */
export async function pruneGateTables(
  transaction: DatabaseTransaction,
  nowMilliseconds: number,
): Promise<void> {
  const dayAgo = new Date(nowMilliseconds - MILLISECONDS_PER_DAY).toISOString();
  await transaction.execute(
    `DELETE FROM outbox_events
     WHERE state IN ('ACCEPTED', 'DUPLICATE') AND device_time < ?`,
    [dayAgo],
  );
  await transaction.execute(
    "DELETE FROM outbox_requests WHERE state = 'ACCEPTED' AND created_at < ?",
    [dayAgo],
  );
  await transaction.execute("DELETE FROM shift_log WHERE at < ?", [
    nowMilliseconds - 7 * MILLISECONDS_PER_DAY,
  ]);
  await transaction.execute(
    `DELETE FROM visits_inside
     WHERE status = 'LEFT' AND pending = 0 AND checked_out_at < ?`,
    [nowMilliseconds - MILLISECONDS_PER_DAY],
  );
}
