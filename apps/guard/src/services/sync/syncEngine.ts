import { type Schema, AppError } from "@gatepass/api-client";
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
import { guardRepository } from "../../data/repositories/guardRepository";
import { handoverRepository } from "../../data/repositories/handoverRepository";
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
import { planPull, retryDelayMilliseconds } from "../../domain/sync/syncPolicy";
import { copy } from "../../i18n/en";
import { useDeviceStore } from "../../state/deviceStore";
import { useGuardSessionStore } from "../../state/guardSessionStore";
import {
  adoptServerTime,
  isClockInDoubt,
  setClockDoubt,
  trustedNow,
} from "../clock/trustedClock";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { createUuidVersion7, loadDeviceCrypto } from "../crypto/ed25519";
import { base64ToBytes } from "../crypto/encoding";
import { readBatteryPercent } from "../telemetry/deviceTelemetry";
import {
  type GuardDirectoryApplier,
  applySyncChange,
  discardStagedChanges,
  stageSyncChanges,
  swapInStagedSnapshot,
} from "./applySyncChanges";

/**
 * The sync engine (SYSTEM_DESIGN section 6). One cycle is always: upload
 * the outbox, pull the gate cache, heartbeat. Cycles are single-flight: a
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

/** The outbox requests this build knows how to send, by path. */
async function sendOutboxRequest(
  requestId: string,
  path: string,
  body: Record<string, unknown>,
  sessionToken: string | null,
): Promise<unknown> {
  switch (path) {
    case "/guard/shift/start": {
      const shiftId = typeof body.shiftId === "string" ? body.shiftId : null;
      const startedShift = await guardApi.startShift(requestId, shiftId);
      const session = sessionRepository.current();
      if (session !== null && session.state === "ON_SHIFT") {
        const confirmedSession = { ...session, shiftId: startedShift.id };
        await getGateDatabase()?.transaction((transaction) =>
          sessionRepository.save(transaction, confirmedSession),
        );
        if (
          useGuardSessionStore.getState().session?.guardId === session.guardId
        ) {
          useGuardSessionStore.getState().setSession(confirmedSession);
        }
      }
      return startedShift;
    }
    case "/guard/shift/handover":
      return guardApi.handOverShift(
        requestId,
        body as Schema<"GuardHandoverRequest">,
        sessionToken,
      );
    default:
      throw new AppError({
        code: "OUTBOX_REQUEST_UNSUPPORTED",
        message: "This build cannot send this queued request.",
        status: 400,
      });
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
  // been upgraded; a request with its own token does not.
  const hasSessionToken = readyRequests.some(
    (readyRequest) => readyRequest.sessionToken === null,
  )
    ? await ensureGuardToken()
    : false;
  for (const readyRequest of readyRequests) {
    if (readyRequest.sessionToken === null && !hasSessionToken) {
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

async function rememberClock(transaction: DatabaseTransaction, serverTime: string) {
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
      const isCursorExpired =
        thrownValue instanceof AppError &&
        thrownValue.code === "SYNC_CURSOR_EXPIRED";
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
          await metaRepository.set(transaction, "resync_cursor", page.nextCursor);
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

/** Returns whether the platform asked for another cycle. */
async function sendHeartbeat(): Promise<boolean> {
  const batteryPercent = readBatteryPercent();
  const gateDatabase = getGateDatabase();
  if (batteryPercent === null || gateDatabase === null) {
    return false;
  }
  const session = sessionRepository.current();
  try {
    const heartbeat = await guardApi.sendHeartbeat({
      batteryPct: batteryPercent,
      pendingEvents: gateCache.pendingCount(),
      cachedPassCount: gateCache.validPassCount(trustedNow()),
      cursor: metaRepository.get("sync_cursor"),
      deviceTime: new Date().toISOString(),
      ...(session === null ? {} : { guardId: session.guardId }),
      client: {
        appVersion: environment.appVersion,
        clockDoubt: isClockInDoubt(),
      } as Schema<"GuardHeartbeatClient">,
    });
    await gateDatabase.transaction((transaction) =>
      rememberClock(transaction, heartbeat.serverTime),
    );
    return heartbeat.syncHint;
  } catch (thrownValue) {
    if (isNetworkFailure(thrownValue)) {
      throw thrownValue;
    }
    return false;
  }
}

async function runCycle(): Promise<SyncCycleResult> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null || useDeviceStore.getState().status === "booting") {
    return "notReady";
  }
  const deviceStore = useDeviceStore.getState();
  deviceStore.update({ isSyncing: true });
  try {
    await uploadEvents();
    await drainRequests();
    await pullChanges();
    await refreshGuardPicker();
    const isHinted = await sendHeartbeat();

    const syncedAt = new Date(trustedNow()).toISOString();
    await getGateDatabase()?.transaction(async (transaction) => {
      await metaRepository.set(transaction, "last_sync_at", syncedAt);
      await metaRepository.set(transaction, "last_wall_ms", Date.now());
      await pruneGateTables(transaction, trustedNow());
    });
    failureCount = 0;
    nextAutomaticAttemptAt = 0;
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
 * `sync.hint {cursor}` from realtime, or `SYNC_HINT` from push: a cycle
 * starts at once unless the hinted cursor is the one already stored.
 */
export function onSyncHint(
  hintedCursor: string | null,
  transport: "realtimeHint" | "pushHint",
): void {
  if (hintedCursor !== null && hintedCursor === metaRepository.get("sync_cursor")) {
    return;
  }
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
