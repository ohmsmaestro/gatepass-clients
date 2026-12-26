import { AppError } from "@gatepass/api-client";
import {
  type GuardAnalyticsEventUpload,
  guardApi,
} from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { telemetryRepository } from "../../data/repositories/telemetryRepository";
import { flushTelemetry } from "./telemetry";

/**
 * Uploads the analytics queue with the sync cycle (GRD-126, PRD section
 * 9): `POST /guard/analytics/events`, oldest first, in batches. An event
 * leaves the queue only when the platform has taken its batch.
 *
 * Best effort and last in the cycle: it never throws, so it cannot fail or
 * delay a cycle, and it has nothing to do with verification. While the
 * platform refuses a batch, the events stay queued and the phone asks
 * again an hour later; the queue is bounded (`ANALYTICS_QUEUE_LIMIT`,
 * oldest dropped), so a platform that never takes them costs a fixed
 * amount of storage.
 */
const BATCH_EVENT_COUNT = 200;
/** At most this many batches a cycle: a long backlog goes up over several. */
const MAXIMUM_BATCHES_PER_CYCLE = 5;
const REFUSED_RETRY_MILLISECONDS = 60 * 60_000;

let isUploading = false;
/** Steady-clock time before which a refused upload is not tried again. */
let refusedUntil = 0;

function toUpload(event: {
  eventId: string | null;
  name: string;
  atMilliseconds: number;
  guardHash: string | null;
  properties: GuardAnalyticsEventUpload["properties"];
}): GuardAnalyticsEventUpload {
  return {
    // The event's own id, the same on every try: the platform stores it once.
    ...(event.eventId === null ? {} : { eventId: event.eventId }),
    name: event.name,
    at: new Date(event.atMilliseconds).toISOString(),
    guardHash: event.guardHash,
    properties: event.properties,
  };
}

/**
 * `createIdempotencyKey` gives one key per batch; a batch that is sent
 * again after a lost answer carries a new key, and the platform still
 * stores each event once, by its `eventId` (the answer's `stored` counts
 * the new ones).
 */
export async function uploadQueuedAnalytics(
  createIdempotencyKey: () => Promise<string>,
): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (
    gateDatabase === null ||
    isUploading ||
    globalThis.performance.now() < refusedUntil
  ) {
    return;
  }
  isUploading = true;
  try {
    // What is still in memory joins the queue first.
    await flushTelemetry();
    for (
      let batchNumber = 0;
      batchNumber < MAXIMUM_BATCHES_PER_CYCLE;
      batchNumber += 1
    ) {
      const queuedEvents =
        telemetryRepository.oldestAnalyticsEvents(BATCH_EVENT_COUNT);
      const lastEvent = queuedEvents[queuedEvents.length - 1];
      if (lastEvent === undefined) {
        return;
      }
      await guardApi.uploadAnalyticsEvents(
        await createIdempotencyKey(),
        queuedEvents.map(toUpload),
      );
      await gateDatabase.transaction((transaction) =>
        telemetryRepository.removeAnalyticsEventsThrough(
          transaction,
          lastEvent.position,
        ),
      );
      if (queuedEvents.length < BATCH_EVENT_COUNT) {
        return;
      }
    }
  } catch (thrownValue) {
    // No signal: the next cycle tries again. A batch the platform refused:
    // the events stay queued and the phone waits before asking again.
    if (thrownValue instanceof AppError && !thrownValue.isNetworkError) {
      refusedUntil = globalThis.performance.now() + REFUSED_RETRY_MILLISECONDS;
    }
  } finally {
    isUploading = false;
  }
}
