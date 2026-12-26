import type { DatabaseTransaction, SqlRow } from "../db/database";
import { getGateDatabase } from "../db/gateDatabaseHandle";
import { RANDOM_UUID_SQL } from "../db/migrations/006_analytics_event_id";

/** One line of the local log (SYSTEM_DESIGN section 21). No personal data. */
export interface LogLine {
  /** Trusted time, epoch milliseconds. */
  atMilliseconds: number;
  level: "info" | "warning" | "error";
  component: string;
  code: string;
  /** HTTP status of a failed call. */
  status: number | null;
  /** The platform's `traceId` of a failed call. */
  traceId: string | null;
}

export interface MetricSample {
  name: string;
  /** "QR.ALLOW"; empty when the metric has one series. */
  label: string;
  value: number;
  atMilliseconds: number;
}

export interface MetricSummary {
  name: string;
  label: string;
  sampleCount: number;
  total: number;
  minimum: number | null;
  maximum: number | null;
  lastValue: number | null;
}

export interface QueuedAnalyticsEvent {
  name: string;
  atMilliseconds: number;
  guardHash: string | null;
  properties: Record<string, string | number | boolean | null>;
}

/** A queued event with its place in the queue and its own id, for the upload. */
export interface StoredAnalyticsEvent extends QueuedAnalyticsEvent {
  position: number;
  /** Given once when the event is queued; the same on every upload. */
  eventId: string | null;
}

interface AnalyticsRow extends SqlRow {
  position: number;
  event_id: string | null;
  name: string;
  at: number;
  guard_hash: string | null;
  properties_json: string;
}

interface LogRow extends SqlRow {
  at: number;
  level: string;
  component: string;
  code: string;
  status: number | null;
  trace_id: string | null;
}

interface MetricRow extends SqlRow {
  name: string;
  label: string;
  sample_count: number;
  total: number;
  minimum: number | null;
  maximum: number | null;
  last_value: number | null;
}

/** The log keeps this many lines; older ones are dropped. */
export const LOG_LINE_LIMIT = 5_000;
/** The analytics queue keeps this many events while nothing takes them. */
export const ANALYTICS_QUEUE_LIMIT = 2_000;

/** `local_log`, `metrics` and `analytics_events` (LogRepo). */
export const telemetryRepository = {
  async appendLogLines(
    transaction: DatabaseTransaction,
    logLines: readonly LogLine[],
  ): Promise<void> {
    for (const logLine of logLines) {
      await transaction.execute(
        `INSERT INTO local_log (at, level, component, code, status, trace_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          logLine.atMilliseconds,
          logLine.level,
          logLine.component,
          logLine.code,
          logLine.status,
          logLine.traceId,
        ],
      );
    }
    await transaction.execute(
      `DELETE FROM local_log WHERE position <= (
         SELECT MAX(position) FROM local_log
       ) - ?`,
      [LOG_LINE_LIMIT],
    );
  },

  /** The newest lines first; empty while no database is open. */
  recentLogLines(lineCount: number): LogLine[] {
    const logRows =
      getGateDatabase()
        ?.prepareQuery<LogRow>(
          `SELECT at, level, component, code, status, trace_id
           FROM local_log ORDER BY position DESC LIMIT ?`,
        )
        .all([lineCount]) ?? [];
    return logRows.map((logRow) => ({
      atMilliseconds: logRow.at,
      level:
        logRow.level === "error" || logRow.level === "warning"
          ? logRow.level
          : "info",
      component: logRow.component,
      code: logRow.code,
      status: logRow.status,
      traceId: logRow.trace_id,
    }));
  },

  async addMetricSamples(
    transaction: DatabaseTransaction,
    samples: readonly MetricSample[],
  ): Promise<void> {
    for (const sample of samples) {
      await transaction.execute(
        `INSERT INTO metrics (name, label, sample_count, total, minimum,
           maximum, last_value, updated_at)
         VALUES (?, ?, 1, ?, ?, ?, ?, ?)
         ON CONFLICT (name, label) DO UPDATE SET
           sample_count = metrics.sample_count + 1,
           total = metrics.total + excluded.total,
           minimum = MIN(COALESCE(metrics.minimum, excluded.minimum), excluded.minimum),
           maximum = MAX(COALESCE(metrics.maximum, excluded.maximum), excluded.maximum),
           last_value = excluded.last_value,
           updated_at = excluded.updated_at`,
        [
          sample.name,
          sample.label,
          sample.value,
          sample.value,
          sample.value,
          sample.value,
          sample.atMilliseconds,
        ],
      );
    }
  },

  metricSummaries(): MetricSummary[] {
    const metricRows =
      getGateDatabase()
        ?.prepareQuery<MetricRow>(
          `SELECT name, label, sample_count, total, minimum, maximum, last_value
           FROM metrics ORDER BY name, label`,
        )
        .all() ?? [];
    return metricRows.map((metricRow) => ({
      name: metricRow.name,
      label: metricRow.label,
      sampleCount: metricRow.sample_count,
      total: metricRow.total,
      minimum: metricRow.minimum,
      maximum: metricRow.maximum,
      lastValue: metricRow.last_value,
    }));
  },

  async queueAnalyticsEvents(
    transaction: DatabaseTransaction,
    events: readonly QueuedAnalyticsEvent[],
  ): Promise<void> {
    for (const event of events) {
      await transaction.execute(
        `INSERT INTO analytics_events
           (event_id, name, at, guard_hash, properties_json)
         VALUES (${RANDOM_UUID_SQL}, ?, ?, ?, ?)`,
        [
          event.name,
          event.atMilliseconds,
          event.guardHash,
          JSON.stringify(event.properties),
        ],
      );
    }
    await transaction.execute(
      `DELETE FROM analytics_events WHERE position <= (
         SELECT MAX(position) FROM analytics_events
       ) - ?`,
      [ANALYTICS_QUEUE_LIMIT],
    );
  },

  /** The oldest queued events, in the order they happened. */
  oldestAnalyticsEvents(eventCount: number): StoredAnalyticsEvent[] {
    const analyticsRows =
      getGateDatabase()
        ?.prepareQuery<AnalyticsRow>(
          `SELECT position, event_id, name, at, guard_hash, properties_json
           FROM analytics_events ORDER BY position LIMIT ?`,
        )
        .all([eventCount]) ?? [];
    return analyticsRows.map((analyticsRow) => {
      let properties: QueuedAnalyticsEvent["properties"];
      try {
        properties = JSON.parse(
          analyticsRow.properties_json,
        ) as QueuedAnalyticsEvent["properties"];
      } catch {
        properties = {};
      }
      return {
        position: analyticsRow.position,
        eventId: analyticsRow.event_id,
        name: analyticsRow.name,
        atMilliseconds: analyticsRow.at,
        guardHash: analyticsRow.guard_hash,
        properties,
      };
    });
  },

  /** Drops the events the platform has taken: everything up to `position`. */
  async removeAnalyticsEventsThrough(
    transaction: DatabaseTransaction,
    position: number,
  ): Promise<void> {
    await transaction.execute(
      "DELETE FROM analytics_events WHERE position <= ?",
      [position],
    );
  },

  queuedAnalyticsCount(): number {
    return (
      getGateDatabase()
        ?.prepareQuery<{ events: number }>(
          "SELECT COUNT(*) AS events FROM analytics_events",
        )
        .first()?.events ?? 0
    );
  },
};
