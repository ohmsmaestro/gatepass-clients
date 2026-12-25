import type { DatabaseTransaction } from "../db/database";
import { getGateDatabase } from "../db/gateDatabaseHandle";
import type { OutboxRepository } from "./outbox";

/**
 * The write half of the outbox, which is what the start of a shift needs.
 * Reading batches and recording results arrive with the sync engine
 * (GRD-119, GRD-120).
 */
type OutboxWriter = Pick<
  OutboxRepository,
  "enqueueEvent" | "enqueueRequest" | "pendingCount"
>;

export const outboxRepository: OutboxWriter & {
  markRequestAccepted(
    transaction: DatabaseTransaction,
    requestId: string,
    result: unknown,
  ): Promise<void>;
} = {
  async enqueueEvent(transaction, event) {
    await transaction.execute(
      `INSERT INTO outbox_events (event_id, device_seq, type, guard_id,
         payload_json, device_time)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        event.id,
        event.deviceSequence,
        event.eventType,
        event.guardId,
        JSON.stringify(event.payload),
        event.occurredAt,
      ],
    );
  },

  async enqueueRequest(transaction, request) {
    await transaction.execute(
      `INSERT INTO outbox_requests (id, method, path, body_json,
         depends_on_json, label, created_at, auth_token)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        request.id,
        request.method,
        request.path,
        request.body === null ? null : JSON.stringify(request.body),
        JSON.stringify(request.dependsOn),
        request.label,
        request.createdAt,
        request.authToken ?? null,
      ],
    );
  },

  async pendingCount() {
    const countRow = getGateDatabase()
      ?.prepareQuery<{ pending: number }>(
        `SELECT
           (SELECT COUNT(*) FROM outbox_events WHERE state = 'PENDING') +
           (SELECT COUNT(*) FROM outbox_requests WHERE state = 'PENDING')
           AS pending`,
      )
      .first();
    return countRow?.pending ?? 0;
  },

  /** A request that was sent straight away and accepted is not sent again. */
  async markRequestAccepted(transaction, requestId, result) {
    await transaction.execute(
      `UPDATE outbox_requests SET state = 'ACCEPTED', result_json = ?
       WHERE id = ?`,
      [JSON.stringify(result ?? null), requestId],
    );
  },
};
