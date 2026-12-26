import type { DatabaseMigration } from "../database";

/**
 * A random UUID (version 4) made by SQLite itself, so every queued
 * analytics event gets its id in the statement that stores it.
 */
export const RANDOM_UUID_SQL = `lower(
  hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
  substr(hex(randomblob(2)), 2) || '-' ||
  substr('89ab', abs(random()) % 4 + 1, 1) ||
  substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))
)`;

/**
 * Schema version 6: each queued analytics event keeps its own id
 * (`eventId` of `POST /guard/analytics/events`). The platform stores an id
 * once, so a batch sent again after a lost answer does not count twice.
 * Device-origin table, additive; events already queued get an id now.
 */
export const analyticsEventIdMigration: DatabaseMigration = {
  version: 6,
  name: "analytics_event_id",
  async up(transaction) {
    await transaction.execute(
      "ALTER TABLE analytics_events ADD COLUMN event_id TEXT",
    );
    await transaction.execute(
      `UPDATE analytics_events SET event_id = ${RANDOM_UUID_SQL}`,
    );
  },
};
