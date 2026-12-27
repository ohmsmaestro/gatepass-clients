import type { DatabaseMigration } from "../database";

/**
 * Schema version 7: a visit that began as a walk-in keeps what the person
 * came for (`walkInPurpose` of the `visitsInside` record), so the on-site
 * list says "Artisan" or "Driver" instead of "Visitor". Additive; rows
 * already on the phone get the value on their next sync.
 */
export const visitWalkInPurposeMigration: DatabaseMigration = {
  version: 7,
  name: "visit_walk_in_purpose",
  async up(transaction) {
    await transaction.execute(
      "ALTER TABLE visits_inside ADD COLUMN walk_in_purpose TEXT",
    );
  },
};
