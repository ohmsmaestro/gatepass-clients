import type { DatabaseMigration } from "../database";

/**
 * Schema version 4: one live pass per gate code (SYSTEM_DESIGN section 4,
 * GRD-111). The plain index of version 2 becomes a unique partial index on
 * `passes (gate_code)` over the rows that are not retired, so a typed code
 * can only ever find one pass that is still in use.
 *
 * `passes` is a synced table: where two live rows already share a code the
 * older row is dropped (the platform reuses a code only once the earlier
 * pass is over), and the next cycle is a full resync so nothing is lost.
 */
export const passCodeUniqueMigration: DatabaseMigration = {
  version: 4,
  name: "pass_code_unique",
  requiresFullResync: true,
  async up(transaction) {
    // Forgetting the cursors makes the next pull a full snapshot.
    await transaction.execute(
      "DELETE FROM meta WHERE key IN ('sync_cursor', 'resync_cursor')",
    );
    await transaction.execute("DELETE FROM sync_staging");
    await transaction.execute(
      `DELETE FROM passes
       WHERE retired = 0
         AND rowid NOT IN (
           SELECT MAX(rowid) FROM passes WHERE retired = 0 GROUP BY gate_code
         )`,
    );
    await transaction.execute(
      `DELETE FROM event_guests
       WHERE NOT EXISTS (SELECT 1 FROM passes WHERE id = event_guests.pass_id)`,
    );
    await transaction.execute("DROP INDEX IF EXISTS passes_gate_code");
    await transaction.execute(
      `CREATE UNIQUE INDEX passes_gate_code_live
         ON passes (gate_code) WHERE retired = 0`,
    );
    // Retired rows are still read by code, to explain a cancelled pass.
    await transaction.execute(
      "CREATE INDEX passes_gate_code_retired ON passes (gate_code, retired)",
    );
  },
};
