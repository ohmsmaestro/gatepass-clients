import {
  type Schema,
  AppError,
  isInvalidCursorError,
} from "@gatepass/api-client";
import { lagosDayKey } from "@gatepass/core";
import { AppState } from "react-native";
import { environment } from "../../app/env";
import { guardApi, hasGuardToken } from "../../data/api/guardApi";
import type { DatabaseTransaction } from "../../data/db/database";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { gateCache } from "../../data/repositories/gateCacheRepository";
import {
  applyEventOutcomes,
  insertShiftLog,
  pendingGateEvents,
  pruneGateTables,
} from "../../data/repositories/gateWrites";
import {
  pruneWalkIns,
  purgeExpiredMedia,
} from "../../data/repositories/gateDesk";
import { guardRepository } from "../../data/repositories/guardRepository";
import { handoverRepository } from "../../data/repositories/handoverRepository";
import { lockoutRepository } from "../../data/repositories/lockoutRepository";
import { metaRepository } from "../../data/repositories/metaRepository";
import { sessionRepository } from "../../data/repositories/sessionRepository";
import {
  MAXIMUM_BATCH_EVENTS,
  buildEventBatch,
  hasClockDoubtFlag,
  interpretBatchResults,
  selectReadyRequests,
  signEventBatch,
} from "../../domain/events/gateEvents";
import {
  planPull,
  retryDelayMilliseconds,
  shouldWipeAfterRefusedSync,
} from "../../domain/sync/syncPolicy";
import {
  type HeartbeatLockout,
  buildHeartbeat,
} from "../../domain/telemetry/heartbeat";
import { copy } from "../../i18n/en";
import { useDeviceStore } from "../../state/deviceStore";
import {
  adoptServerTime,
  isClockInDoubt,
  setClockDoubt,
  trustedNow,
} from "../clock/trustedClock";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { createUuidVersion7, loadDeviceCrypto } from "../crypto/ed25519";
import { base64ToBytes } from "../crypto/encoding";
import { deleteLocalFile } from "../media/localFiles";
import { uploadPendingMedia } from "../media/mediaService";
import { readPushToken } from "../notifications/pushToken";
import { uploadQueuedAnalytics } from "../telemetry/analyticsUpload";
import { readBattery, readIsRooted } from "../telemetry/deviceTelemetry";
import { recordMetric, trackEvent, writeLog } from "../telemetry/telemetry";
import {
  type GuardDirectoryApplier,
  applySyncChange,
  discardStagedChanges,
  stageSyncChanges,
  swapInStagedSnapshot,
} from "./applySyncChanges";
import {
  canSendWithDeviceToken,
  isAlreadyDone,
  sendOutboxRequest,
} from "./outboxSenders";

/**
 * The sync engine (SYSTEM_DESIGN section 6). One cycle is always: upload
 * the outbox, pull the gate cache, heartbeat, then the photo queue. Cycles are single-flight: a
 * trigger that arrives during a cycle makes one more cycle run after it.
 *
 * Triggers: app start, return to the foreground, a 60 second tick, a hint
 * from realtime or push (`onSyncHint`), "Try sync now", begin shift and
 * handover. After a failure the next automatic cycle waits for the backoff
 * (2 s doubling to 5 minutes, ±20 %); a request by the guard never waits.
 */
export type SyncTrigger =
  | "bootstrap"
  | "foreground"
  | "serviceTick"
  | "realtimeHint"
  | "pushHint"
  | "userRequest"
  | "shiftStart"
  | "handover"
  | "afterAction";

export type SyncCycleResult = "synced" | "offline" | "failed" | "notReady";

const TICK_MILLISECONDS = 60_000;
/** A gate action is uploaded this soon after it is saved. */
const AFTER_ACTION_DELAY_MILLISECONDS = 1_500;
const MAXIMUM_PAGES_PER_CYCLE = 200;
const MAXIMUM_BATCHES_PER_CYCLE = 60;

const directoryApplier: GuardDirectoryApplier = {
  applyGuardUpsert: guardRepository.applyGuardUpsert,
  applyGuardDelete: guardRepository.applyGuardDelete,
  applyRosterUpsert: guardRepository.applyRosterUpsert,
  applyRosterDelete: guardRepository.applyRosterDelete,
  applyHandoverUpsert: handoverRepository.applyUpsert,
  applyHandoverDelete: handoverRepository.applyDelete,
};

/** Set by the session service: gets a guard token for `Guard` calls, if it can. */
let ensureGuardToken: () => Promise<boolean> = async () => hasGuardToken();

export function setGuardTokenProvider(provider: () => Promise<boolean>): void {
  ensureGuardToken = provider;
}

/**
 * Set by the gate engine: wipes the phone when the five-day rule applies
 * (the platform refuses a phone that has not synced for five days).
 */
let onSyncRefusedAfterLongSilence: (() => void) | null = null;

export function setLongSilenceWipeHandler(handler: (() => void) | null): void {
  onSyncRefusedAfterLongSilence = handler;
}

let cycleInProgress: Promise<SyncCycleResult> | null = null;
let shouldRunAgain = false;
let failureCount = 0;
let nextAutomaticAttemptAt = 0;
let tickTimer: ReturnType<typeof setInterval> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let afterActionTimer: ReturnType<typeof setTimeout> | null = null;
let appStateSubscription: { remove(): void } | null = null;

function isNetworkFailure(thrownValue: unknown): boolean {
  return thrownValue instanceof AppError && thrownValue.isNetworkError;
}

async function createIdempotencyKey(): Promise<string> {
  const deviceCrypto = await loadDeviceCrypto();
  return createUuidVersion7(deviceCrypto.randomBytes(16), trustedNow());
}

/** Signs and sends pending events, oldest first, until none is left. */
async function uploadEvents(isLastAttempt = false): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return;
  }
  const deviceSecrets = await deviceKeyStore.readDeviceSecrets();
  const devicePrivateKey = deviceSecrets
    ? base64ToBytes(deviceSecrets.devicePrivateKey)
    : null;
  if (devicePrivateKey === null) {
    return;
  }
  const deviceCrypto = await loadDeviceCrypto();

  for (
    let batchCount = 0;
    batchCount < MAXIMUM_BATCHES_PER_CYCLE;
    batchCount += 1
  ) {
    const pendingEvents = await gateDatabase.transaction((transaction) =>
      pendingGateEvents(transaction, MAXIMUM_BATCH_EVENTS),
    );
    const batch = buildEventBatch(pendingEvents);
    if (batch === null) {
      return;
    }
    const signedBatch = signEventBatch(batch, (body) =>
      deviceCrypto.sign(body, devicePrivateKey),
    );
    const results = await guardApi.uploadEvents(
      await createIdempotencyKey(),
      signedBatch,
      isLastAttempt,
    );
    const outcomes = interpretBatchResults(batch.events, results ?? []);
    const summary = await gateDatabase.transaction(async (transaction) => {
      const outcomeSummary = await applyEventOutcomes(transaction, outcomes);
      for (const eventId of outcomeSummary.postRevocationEventIds) {
        // Section 6.4: the entry stays, the estate office has been told.
        await insertShiftLog(transaction, {
          eventId: `${eventId}:post-revocation`,
          atMilliseconds: trustedNow(),
          kind: "POST_REVOCATION",
          filter: "INCIDENTS",
          title: copy.shiftLog.postRevocationTitle,
          detail: copy.shiftLog.postRevocationDetail,
          guardId: null,
          visitId: null,
          passId: null,
        });
      }
      if (hasClockDoubtFlag(outcomes)) {
        await metaRepository.set(transaction, "clock_doubt", true);
      }
      return outcomeSummary;
    });
    if (hasClockDoubtFlag(outcomes)) {
      setClockDoubt(true);
    }
    if (
      isLastAttempt ||
      summary.acceptedCount + summary.rejectedCount === 0 ||
      pendingEvents.length < MAXIMUM_BATCH_EVENTS
    ) {
      // Nothing moved, or that was the last batch: the rest waits a cycle.
      return;
    }
  }
}

interface RequestRow {
  [column: string]: string | number | null | Uint8Array;
  id: string;
  method: string;
  path: string;
  body_json: string | null;
  depends_on_json: string;
  auth_token: string | null;
}

function parseJson<Value>(text: string | null, fallback: Value): Value {
  if (text === null) {
    return fallback;
  }
  try {
    return JSON.parse(text) as Value;
  } catch {
    return fallback;
  }
}

async function setRequestState(
  transaction: DatabaseTransaction,
  requestId: string,
  state: "ACCEPTED" | "REJECTED" | "PENDING",
  result: unknown,
): Promise<void> {
  await transaction.execute(
    `UPDATE outbox_requests
     SET state = ?, result_json = ?, attempts = attempts + 1 WHERE id = ?`,
    [state, JSON.stringify(result ?? null), requestId],
  );
}

/** Sends queued requests in dependency order (SYSTEM_DESIGN section 6.3). */
async function drainRequests(): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return;
  }
  const { requestRows, waitingEventIds } = await gateDatabase.transaction(
    async (transaction) => ({
      requestRows: await transaction.query<RequestRow>(
        `SELECT id, method, path, body_json, depends_on_json, auth_token
         FROM outbox_requests WHERE state = 'PENDING' ORDER BY created_at, id`,
      ),
      waitingEventIds: new Set(
        (
          await transaction.query<{ event_id: string }>(
            "SELECT event_id FROM outbox_events WHERE state = 'PENDING'",
          )
        ).map((eventRow) => eventRow.event_id),
      ),
    }),
  );
  if (requestRows.length === 0) {
    return;
  }
  const readyRequests = selectReadyRequests(
    requestRows.map((requestRow) => ({
      id: requestRow.id,
      path: requestRow.path,
      body: parseJson<Record<string, unknown>>(requestRow.body_json, {}),
      dependsOn: parseJson<string[]>(requestRow.depends_on_json, []),
      sessionToken: requestRow.auth_token,
    })),
    (outboxId) => waitingEventIds.has(outboxId),
  );
  if (readyRequests.length === 0) {
    return;
  }
  // `Guard` calls of the current session wait until an offline sign-in has
  // been upgraded; a request with its own token does not, and neither does
  // one the device token can carry signed (an emergency alert).
  const hasSessionToken = readyRequests.some(
    (readyRequest) => readyRequest.sessionToken === null,
  )
    ? await ensureGuardToken()
    : false;
  for (const readyRequest of readyRequests) {
    if (
      readyRequest.sessionToken === null &&
      !hasSessionToken &&
      !canSendWithDeviceToken(readyRequest.path)
    ) {
      continue;
    }
    try {
      const result = await sendOutboxRequest(
        readyRequest.id,
        readyRequest.path,
        readyRequest.body,
        readyRequest.sessionToken,
      );
      await gateDatabase.transaction((transaction) =>
        setRequestState(transaction, readyRequest.id, "ACCEPTED", result),
      );
    } catch (thrownValue) {
      const status =
        thrownValue instanceof AppError ? thrownValue.status : undefined;
      if (isAlreadyDone(readyRequest.path, thrownValue)) {
        // A retry of a call the platform had already applied.
        await gateDatabase.transaction((transaction) =>
          setRequestState(transaction, readyRequest.id, "ACCEPTED", null),
        );
        continue;
      }
      if (status === 401 && readyRequest.sessionToken !== null) {
        // The session it belonged to is over on the platform too; the
        // SHIFT_ENDED event already carries the facts of the shift.
        await gateDatabase.transaction((transaction) =>
          transaction.execute("DELETE FROM outbox_requests WHERE id = ?", [
            readyRequest.id,
          ]),
        );
        continue;
      }
      const isRefused =
        status !== undefined &&
        status >= 400 &&
        status < 500 &&
        status !== 401 &&
        status !== 408 &&
        status !== 429;
      if (!isRefused) {
        throw thrownValue;
      }
      // A validation error will not go away: kept, shown on 94, not resent.
      await gateDatabase.transaction((transaction) =>
        setRequestState(transaction, readyRequest.id, "REJECTED", {
          code: thrownValue instanceof AppError ? thrownValue.code : null,
        }),
      );
    }
  }
}

async function rememberClock(
  transaction: DatabaseTransaction,
  serverTime: string,
) {
  await metaRepository.set(
    transaction,
    "clock_offset_ms",
    adoptServerTime(serverTime),
  );
  await metaRepository.set(transaction, "clock_doubt", isClockInDoubt());
}

/** Pulls every page since the cursor; a full resync is staged, then swapped. */
async function pullChanges(): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return;
  }
  let { cursor, isFullResync } = planPull(
    metaRepository.get("sync_cursor"),
    metaRepository.get("resync_cursor"),
  );
  let hasRestarted = false;
  let shouldDiscardStaging = isFullResync && cursor === null;

  for (let pageCount = 0; pageCount < MAXIMUM_PAGES_PER_CYCLE; pageCount += 1) {
    let page: Schema<"GuardSyncResponse">;
    try {
      page = await guardApi.pullSync(cursor);
    } catch (thrownValue) {
      // `410 SYNC_CURSOR_EXPIRED`: by code, or by status alone from a
      // proxy that dropped the body. A cursor the platform cannot read
      // (`INVALID_CURSOR`) is treated the same way.
      const isCursorExpired =
        cursor !== null &&
        (isInvalidCursorError(thrownValue) ||
          (thrownValue instanceof AppError &&
            (thrownValue.code === "SYNC_CURSOR_EXPIRED" ||
              thrownValue.status === 410)));
      if (!isCursorExpired || hasRestarted) {
        throw thrownValue;
      }
      // The change log no longer reaches this cursor: full resync.
      hasRestarted = true;
      cursor = null;
      isFullResync = true;
      shouldDiscardStaging = true;
      continue;
    }
    if (page.fullResync && !isFullResync) {
      // The platform answered a delta request with the start of a snapshot.
      isFullResync = true;
      shouldDiscardStaging = true;
    }

    const isStaged = isFullResync;
    const shouldDiscard = shouldDiscardStaging;
    await gateDatabase.transaction(async (transaction) => {
      if (isStaged) {
        if (shouldDiscard) {
          await discardStagedChanges(transaction);
        }
        await stageSyncChanges(transaction, page.changes);
        if (page.hasMore) {
          await metaRepository.set(
            transaction,
            "resync_cursor",
            page.nextCursor,
          );
        } else {
          // The swap: old cache out, complete snapshot in, one commit.
          await swapInStagedSnapshot(transaction, directoryApplier);
          await metaRepository.set(transaction, "sync_cursor", page.nextCursor);
          await metaRepository.remove(transaction, "resync_cursor");
          await metaRepository.set(
            transaction,
            "last_full_sync_at",
            new Date(Date.parse(page.serverTime) || trustedNow()).toISOString(),
          );
        }
      } else {
        for (const change of page.changes) {
          await applySyncChange(transaction, change, directoryApplier);
        }
        // The cursor commits with the page it belongs to.
        await metaRepository.set(transaction, "sync_cursor", page.nextCursor);
      }
      await rememberClock(transaction, page.serverTime);
    });
    shouldDiscardStaging = false;
    cursor = page.nextCursor;
    if (!page.hasMore) {
      return;
    }
  }
}

/** The picker statuses ("Arrived" on 98); a failure here does not fail the cycle. */
async function refreshGuardPicker(): Promise<void> {
  try {
    const pickerItems = await guardApi.listGuards();
    await getGateDatabase()?.transaction((transaction) =>
      guardRepository.replacePickerList(
        transaction,
        pickerItems,
        lagosDayKey(trustedNow()),
      ),
    );
  } catch (thrownValue) {
    if (isNetworkFailure(thrownValue)) {
      throw thrownValue;
    }
  }
}

/** Lockouts the platform has not heard of yet (SYSTEM_DESIGN section 5.3). */
function unreportedLockouts(guardId: string | null): HeartbeatLockout[] {
  const lockout = lockoutRepository.read();
  if (
    lockout.isReported ||
    lockout.lock === null ||
    lockout.lock.lockedAt === ""
  ) {
    return [];
  }
  return [
    {
      at: lockout.lock.lockedAt,
      level: lockout.lockLevel,
      ...(guardId === null ? {} : { guardId }),
    },
  ];
}

/**
 * The heartbeat with the phone's telemetry (section 19). Skipped while the
 * battery level cannot be read, because `batteryPct` is required. Returns
 * whether the platform asked for another cycle.
 */
async function sendHeartbeat(): Promise<boolean> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return false;
  }
  const battery = await readBattery();
  const session = sessionRepository.current();
  const lockouts = unreportedLockouts(session?.guardId ?? null);
  const body = buildHeartbeat({
    batteryLevel: battery.level,
    isCharging: battery.isCharging,
    pendingEvents: gateCache.pendingCount(),
    cachedPassCount: gateCache.countSaved(),
    cursor: metaRepository.get("sync_cursor"),
    deviceNowMilliseconds: Date.now(),
    guardId: session?.guardId ?? null,
    pushToken: await readPushToken(),
    appVersion: environment.appVersion,
    isClockInDoubt: isClockInDoubt(),
    isRooted: await readIsRooted(),
    lockouts,
  });
  if (body === null) {
    return false;
  }
  try {
    const heartbeat = await guardApi.sendHeartbeat(
      body as Schema<"GuardHeartbeatRequest">,
    );
    await gateDatabase.transaction(async (transaction) => {
      await rememberClock(transaction, heartbeat.serverTime);
      if (lockouts.length > 0) {
        await transaction.execute(
          "UPDATE lockout SET reported = 1 WHERE slot = 1",
        );
      }
    });
    return heartbeat.syncHint;
  } catch (thrownValue) {
    if (isNetworkFailure(thrownValue)) {
      throw thrownValue;
    }
    return false;
  }
}

/**
 * The last step of the five-day rule. The failed cycle may have been
 * refused for the guard's session rather than for the phone, so the phone
 * token is tried on its own; only a refusal of that wipes the phone.
 */
async function wipeIfDeviceIsRefused(): Promise<void> {
  try {
    await guardApi.listGuards();
  } catch (thrownValue) {
    const status = thrownValue instanceof AppError ? thrownValue.status : null;
    if (status === 401 || status === 403) {
      writeLog({
        level: "error",
        component: "sync",
        code: "sync.wipe_after_silence",
        status,
      });
      onSyncRefusedAfterLongSilence?.();
    }
  }
}

/** Listeners told after every cycle that reached the platform. */
const afterSyncListeners = new Set<() => void>();

/** Runs `listener` after each successful cycle. Returns the unsubscribe. */
export function onSynced(listener: () => void): () => void {
  afterSyncListeners.add(listener);
  return () => {
    afterSyncListeners.delete(listener);
  };
}

async function runCycle(): Promise<SyncCycleResult> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null || useDeviceStore.getState().status === "booting") {
    return "notReady";
  }
  const deviceStore = useDeviceStore.getState();
  deviceStore.update({ isSyncing: true });
  const cycleStartedAt = globalThis.performance.now();
  // Read before the cycle: what counts is how long the phone had been
  // silent when the platform refused it.
  const previousSyncAt = metaRepository.get("last_sync_at");
  try {
    await uploadEvents();
    await drainRequests();
    await pullChanges();
    await refreshGuardPicker();
    const isHinted = await sendHeartbeat();

    const syncedAt = new Date(trustedNow()).toISOString();
    let expiredMediaPaths: string[] = [];
    await getGateDatabase()?.transaction(async (transaction) => {
      await metaRepository.set(transaction, "last_sync_at", syncedAt);
      await metaRepository.set(transaction, "last_wall_ms", Date.now());
      await pruneGateTables(transaction, trustedNow());
      await pruneWalkIns(transaction, trustedNow());
      expiredMediaPaths = await purgeExpiredMedia(transaction, trustedNow());
    });
    // "Kept 30 days, then deleted": the files go with their rows.
    for (const expiredMediaPath of expiredMediaPaths) {
      await deleteLocalFile(expiredMediaPath);
    }
    // Photos and voice notes go after the events they belong to.
    await uploadPendingMedia().catch(() => undefined);
    // Analytics last: best effort, never part of a cycle's outcome.
    void uploadQueuedAnalytics(createIdempotencyKey);
    for (const listener of afterSyncListeners) {
      listener();
    }
    failureCount = 0;
    nextAutomaticAttemptAt = 0;
    const cycleMilliseconds = globalThis.performance.now() - cycleStartedAt;
    recordMetric("sync_cycle_ms", cycleMilliseconds);
    recordMetric("outbox_depth", gateCache.pendingCount());
    trackEvent("sync_completed", { ms: Math.round(cycleMilliseconds) });
    deviceStore.update({
      isSyncing: false,
      connectivity: "online",
      lastSyncAt: syncedAt,
      isClockInDoubt: isClockInDoubt(),
    });
    if (isHinted) {
      shouldRunAgain = true;
    }
    return "synced";
  } catch (thrownValue) {
    const isOffline = isNetworkFailure(thrownValue);
    failureCount += 1;
    const retryAfterSeconds =
      thrownValue instanceof AppError
        ? (thrownValue.numberDetail("retryAfterSeconds") ?? null)
        : null;
    const delay = retryDelayMilliseconds(
      failureCount,
      retryAfterSeconds,
      Math.random(),
    );
    nextAutomaticAttemptAt = Date.now() + delay;
    scheduleRetry(delay);
    deviceStore.update({
      isSyncing: false,
      connectivity: isOffline ? "offline" : "online",
      isClockInDoubt: isClockInDoubt(),
    });
    const failureCode =
      thrownValue instanceof AppError ? thrownValue.code : "UNKNOWN_ERROR";
    if (!isOffline) {
      // No signal is the ordinary state of a gate; only a refusal is logged.
      recordMetric("sync_failures", 1);
      writeLog({ level: "warning", component: "sync", code: "sync.failed" });
      trackEvent("sync_failed", { error: failureCode });
    }
    if (
      shouldWipeAfterRefusedSync({
        lastSyncAtMilliseconds:
          previousSyncAt === null ? null : Date.parse(previousSyncAt),
        nowMilliseconds: trustedNow(),
        failureStatus:
          thrownValue instanceof AppError ? (thrownValue.status ?? null) : null,
      })
    ) {
      void wipeIfDeviceIsRefused();
    }
    return isOffline ? "offline" : "failed";
  }
}

function scheduleRetry(delayMilliseconds: number): void {
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
  }
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void requestSync("serviceTick");
  }, delayMilliseconds);
}

/**
 * Asks for a cycle. Resolves with the result of the cycle that covers this
 * request: the one in flight is followed by one more, so what was written
 * before the call is always uploaded by the time the promise resolves.
 */
export function requestSync(trigger: SyncTrigger): Promise<SyncCycleResult> {
  const isAutomatic = trigger === "serviceTick" || trigger === "foreground";
  if (cycleInProgress !== null) {
    if (isAutomatic) {
      return cycleInProgress;
    }
    shouldRunAgain = true;
    const cycleToFollow = cycleInProgress;
    return cycleToFollow.then(() => cycleInProgress ?? cycleToFollow);
  }
  if (isAutomatic && Date.now() < nextAutomaticAttemptAt) {
    // Backing off after a failure; the retry timer will run the cycle.
    return Promise.resolve("offline");
  }
  const startedCycle: Promise<SyncCycleResult> = runCycle().finally(() => {
    cycleInProgress = null;
    if (shouldRunAgain) {
      shouldRunAgain = false;
      void requestSync("realtimeHint");
    }
  });
  cycleInProgress = startedCycle;
  return startedCycle;
}

/** A cycle with a time budget: `null` when it did not finish in time. */
export function requestSyncWithin(
  trigger: SyncTrigger,
  budgetMilliseconds: number,
): Promise<SyncCycleResult | null> {
  return Promise.race([
    requestSync(trigger),
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), budgetMilliseconds);
    }),
  ]);
}

/** A gate action was saved: upload it shortly, batching quick actions together. */
export function requestSyncAfterAction(): void {
  if (afterActionTimer !== null) {
    return;
  }
  afterActionTimer = setTimeout(() => {
    afterActionTimer = null;
    void requestSync("afterAction");
  }, AFTER_ACTION_DELAY_MILLISECONDS);
}

/**
 * `sync.hint {cause}` from realtime, or `SYNC_HINT` from push: something
 * changed on the platform, so a cycle starts at once. The hint names no
 * cursor; hints that arrive while a cycle runs share the one after it.
 */
export function onSyncHint(transport: "realtimeHint" | "pushHint"): void {
  void requestSync(transport);
}

/** Starts the triggers. Safe to call again; the first cycle runs at once. */
export function startSyncEngine(): void {
  if (tickTimer === null) {
    tickTimer = setInterval(() => {
      void requestSync("serviceTick");
    }, TICK_MILLISECONDS);
  }
  appStateSubscription ??= AppState.addEventListener("change", (appState) => {
    if (appState === "active") {
      void requestSync("foreground");
    }
  });
  void requestSync("bootstrap");
}

export function stopSyncEngine(): void {
  if (tickTimer !== null) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (afterActionTimer !== null) {
    clearTimeout(afterActionTimer);
    afterActionTimer = null;
  }
  appStateSubscription?.remove();
  appStateSubscription = null;
  failureCount = 0;
  nextAutomaticAttemptAt = 0;
  shouldRunAgain = false;
}

/**
 * The one upload before a revoked phone is wiped (SYSTEM_DESIGN section 3):
 * whatever the outbox holds is offered to the platform once, which
 * quarantines it for the security lead. Never throws.
 */
export async function uploadOutboxBeforeWipe(): Promise<void> {
  stopSyncEngine();
  try {
    await cycleInProgress?.catch(() => undefined);
    await uploadEvents(true);
  } catch {
    // The wipe goes ahead whatever the platform answered.
  }
}
