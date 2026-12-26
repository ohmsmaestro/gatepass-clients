import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import {
  type LogLine,
  type MetricSample,
  type QueuedAnalyticsEvent,
  telemetryRepository,
} from "../../data/repositories/telemetryRepository";
import {
  type TelemetryValue,
  scrubCode,
  scrubHttpStatus,
  scrubProperties,
  scrubTraceId,
} from "../../domain/telemetry/scrub";
import { trustedNow } from "../clock/trustedClock";

/**
 * The phone's own telemetry (guard ARCHITECTURE section 3,
 * `services/telemetry`; SYSTEM_DESIGN section 21; GRD-126): the ring-buffer
 * log, the metrics table and the analytics queue of PRD section 9.
 *
 * Nothing here talks to a vendor. The analytics queue goes to the
 * platform with the sync cycle (`analyticsUpload.ts`); the log and the
 * metrics stay on the phone (the platform has no endpoint for the metric
 * summary yet), and crash reporting goes through the `CrashReporter` seam
 * (`crashReporter.ts`, `crashServiceAdapter.ts`). Every value is
 * scrubbed by shape before it is kept (`domain/telemetry/scrub`), so a PIN,
 * a token, a name, a plate or a gate code cannot reach the tables.
 *
 * Writes are buffered and flushed together, off the path of a gate action:
 * telemetry never delays a verdict and never fails one.
 */
export type LogComponent =
  | "api"
  | "app"
  | "clock"
  | "crash"
  | "media"
  | "realtime"
  | "session"
  | "sync"
  | "updates"
  | "verifier";

export interface LogEntry {
  level: LogLine["level"];
  component: LogComponent;
  /** An error or event code: `DEVICE_REVOKED`, `sync.failed`. */
  code: string;
  status?: number | null;
  traceId?: string | null;
}

/** The analytics events of PRD section 9. */
export type AnalyticsEventName =
  | "device_enrolled"
  | "device_wiped"
  | "guard_signed_in"
  | "pin_failed"
  | "device_locked"
  | "shift_started"
  | "shift_ended"
  | "verify_completed"
  | "scan_failed"
  | "checkin_recorded"
  | "checkout_recorded"
  | "denial_logged"
  | "ask_host_sent"
  | "ask_host_resolved"
  | "walkin_requested"
  | "walkin_resolved"
  | "call_started"
  | "call_outcome"
  | "watchlist_matched"
  | "incident_reported"
  | "sos_sent"
  | "sos_cancelled"
  | "sync_completed"
  | "sync_failed"
  | "overstay_alert_shown";

/** The client metrics of SYSTEM_DESIGN section 21. */
export type MetricName =
  | "verify_ms"
  | "sync_cycle_ms"
  | "sync_changes"
  | "sync_failures"
  | "outbox_depth"
  | "outbox_oldest_age_s"
  | "revocation_apply_s"
  | "photo_upload_ms"
  | "photo_queue_depth"
  | "stomp_connected_ratio"
  | "clock_offset_ms"
  | "battery_pct"
  | "cold_start_ms";

const FLUSH_DELAY_MILLISECONDS = 2_000;
/** Kept in memory while no database is open or a flush is running. */
const MAXIMUM_BUFFERED_ITEMS = 500;

let bufferedLogLines: LogLine[] = [];
let bufferedSamples: MetricSample[] = [];
let bufferedEvents: QueuedAnalyticsEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let isFlushing = false;

function keepWithinLimit<Item>(items: Item[]): void {
  if (items.length > MAXIMUM_BUFFERED_ITEMS) {
    items.splice(0, items.length - MAXIMUM_BUFFERED_ITEMS);
  }
}

function scheduleFlush(): void {
  flushTimer ??= setTimeout(() => {
    flushTimer = null;
    void flushTelemetry();
  }, FLUSH_DELAY_MILLISECONDS);
}

/**
 * Writes what is buffered in one transaction. Without an open database
 * (before enrolment, after a wipe) the buffer waits, capped.
 */
export async function flushTelemetry(): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (
    gateDatabase === null ||
    isFlushing ||
    (bufferedLogLines.length === 0 &&
      bufferedSamples.length === 0 &&
      bufferedEvents.length === 0)
  ) {
    return;
  }
  isFlushing = true;
  const logLines = bufferedLogLines;
  const samples = bufferedSamples;
  const events = bufferedEvents;
  bufferedLogLines = [];
  bufferedSamples = [];
  bufferedEvents = [];
  try {
    await gateDatabase.transaction(async (transaction) => {
      if (logLines.length > 0) {
        await telemetryRepository.appendLogLines(transaction, logLines);
      }
      if (samples.length > 0) {
        await telemetryRepository.addMetricSamples(transaction, samples);
      }
      if (events.length > 0) {
        await telemetryRepository.queueAnalyticsEvents(transaction, events);
      }
    });
  } catch {
    // Telemetry is best effort: what could not be written is dropped
    // rather than retried against a database that is closing.
  } finally {
    isFlushing = false;
  }
}

/** Drops what is buffered: a wipe leaves nothing of the old enrolment. */
export function discardBufferedTelemetry(): void {
  bufferedLogLines = [];
  bufferedSamples = [];
  bufferedEvents = [];
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
}

/** One line for the local log. Never throws. */
export function writeLog(entry: LogEntry): void {
  bufferedLogLines.push({
    atMilliseconds: trustedNow(),
    level: entry.level,
    component: entry.component,
    code: scrubCode(entry.code),
    status: scrubHttpStatus(entry.status),
    traceId: scrubTraceId(entry.traceId),
  });
  keepWithinLimit(bufferedLogLines);
  scheduleFlush();
}

/** One sample of a client metric; `label` separates series ("QR.ALLOW"). */
export function recordMetric(
  name: MetricName,
  value: number,
  label = "",
): void {
  if (!Number.isFinite(value)) {
    return;
  }
  bufferedSamples.push({
    name,
    label: label === "" ? "" : scrubCode(label),
    value,
    atMilliseconds: trustedNow(),
  });
  keepWithinLimit(bufferedSamples);
  scheduleFlush();
}

/**
 * Queues an analytics event. `guardHash` is the hashed guard id
 * (`hashGuardId`), never the id itself; the estate, gate, device and app
 * version are added by whoever uploads the queue.
 */
export function trackEvent(
  name: AnalyticsEventName,
  properties: Readonly<Record<string, TelemetryValue | undefined>> = {},
  guardHash: string | null = null,
): void {
  bufferedEvents.push({
    name,
    atMilliseconds: trustedNow(),
    guardHash: scrubTraceId(guardHash),
    properties: scrubProperties(properties),
  });
  keepWithinLimit(bufferedEvents);
  scheduleFlush();
}

/** What `data/api` reports about a failed call. */
interface FailedCallReport {
  code: string;
  status: number | null;
  traceId: string | null;
}

/** A gate with no signal fails a call every minute: one line per stretch is enough. */
const REPEATED_FAILURE_GAP_MILLISECONDS = 5 * 60_000;
let lastUntracedFailure: { code: string; atMilliseconds: number } | null = null;

/**
 * A failed call to the platform: its code, status and `traceId` go to the
 * local log (GRD-116). A failure the platform never saw has no trace id;
 * the same one is then written once every five minutes, not every time.
 */
export function logFailedCall(failedCall: FailedCallReport): void {
  if (failedCall.traceId === null) {
    const nowMilliseconds = globalThis.performance.now();
    if (
      lastUntracedFailure !== null &&
      lastUntracedFailure.code === failedCall.code &&
      nowMilliseconds - lastUntracedFailure.atMilliseconds <
        REPEATED_FAILURE_GAP_MILLISECONDS
    ) {
      return;
    }
    lastUntracedFailure = {
      code: failedCall.code,
      atMilliseconds: nowMilliseconds,
    };
  }
  writeLog({
    level: "warning",
    component: "api",
    code: failedCall.code,
    status: failedCall.status,
    traceId: failedCall.traceId,
  });
}

/** The last lines of the log, newest first, for a support export. */
export function readRecentLog(lineCount: number): LogLine[] {
  return telemetryRepository.recentLogLines(lineCount);
}
