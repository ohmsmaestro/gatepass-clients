/**
 * Table names of the local database. Only `services/sync` writes synced
 * tables; only use-case functions write device-origin tables.
 */
export const SYNCED_TABLES = [
  "passes",
  "tombstones",
  "reserved_codes",
  "signing_keys",
  "device_keys",
  "units",
  "watchlist",
  "visits_inside",
  "rules",
  "guards",
  "roster",
  "handover",
  "announcements",
] as const;

export const DEVICE_ORIGIN_TABLES = [
  "outbox_events",
  "outbox_requests",
  "media_files",
  "shift_log",
  "guard_session",
  "lockout",
  "seen_today",
  "meta",
  "timers",
  "sos_alerts",
  "walk_in_requests",
  "local_log",
  "metrics",
  "analytics_events",
] as const;

export type SyncedTableName = (typeof SYNCED_TABLES)[number];
export type DeviceOriginTableName = (typeof DEVICE_ORIGIN_TABLES)[number];
