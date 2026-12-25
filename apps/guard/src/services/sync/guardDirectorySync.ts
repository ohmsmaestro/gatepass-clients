import { type Schema, AppError } from "@gatepass/api-client";
import { lagosDayKey } from "@gatepass/core";
import type { DatabaseTransaction } from "../../data/db/database";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { guardApi } from "../../data/api/guardApi";
import { guardRepository } from "../../data/repositories/guardRepository";
import { handoverRepository } from "../../data/repositories/handoverRepository";
import { metaRepository } from "../../data/repositories/metaRepository";
import { useDeviceStore } from "../../state/deviceStore";
import { adoptServerTime, trustedNow } from "../clock/trustedClock";

/**
 * Keeps the guard list on the phone: the picker answer of `GET
 * /guard/guards` and the `guards`, `roster` and `handover` collections of
 * `GET /guard/sync` (the PIN verifiers for offline sign-in travel in
 * `guards`).
 *
 * This is the part of the sync engine that enrolment and sign-in need
 * (GRD-118 builds the engine). It pages with its own cursor
 * (`guard_directory_cursor`) and never writes `sync_cursor`, so the engine's
 * first run still starts from a full snapshot of every collection.
 */
export type GuardDirectorySyncResult = "synced" | "offline" | "failed";

const MAXIMUM_PAGES_PER_RUN = 40;

type SyncChange = Schema<"GuardSyncChange">;

/** The record key of a `DELETE` change. */
function deletedRecordId(change: SyncChange): string | null {
  const recordId = (change.record as { id?: unknown }).id;
  return typeof recordId === "string" ? recordId : null;
}

/** Applies the collections this phone keeps so far; the rest are ignored. */
async function applyChange(
  transaction: DatabaseTransaction,
  change: SyncChange,
): Promise<void> {
  const isDelete = change.op === "DELETE";
  const recordId = deletedRecordId(change);
  switch (change.collection) {
    case "guards":
      if (isDelete) {
        if (recordId !== null) {
          await guardRepository.applyGuardDelete(transaction, recordId);
        }
      } else {
        await guardRepository.applyGuardUpsert(
          transaction,
          change.record as Schema<"GuardSyncGuardRecord">,
        );
      }
      return;
    case "roster":
      if (isDelete) {
        if (recordId !== null) {
          await guardRepository.applyRosterDelete(transaction, recordId);
        }
      } else {
        await guardRepository.applyRosterUpsert(
          transaction,
          change.record as Schema<"GuardRosterShift">,
        );
      }
      return;
    case "handover":
      if (isDelete) {
        if (recordId !== null) {
          await handoverRepository.applyDelete(transaction, recordId);
        }
      } else {
        await handoverRepository.applyUpsert(
          transaction,
          change.record as Schema<"GuardSyncHandoverRecord">,
        );
      }
      return;
    default:
      return;
  }
}

async function pullGuardCollections(): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return;
  }
  let cursor: string | null = metaRepository.get("guard_directory_cursor");
  let hasDroppedSyncedRows = false;
  let hasRestarted = false;

  for (let pageCount = 0; pageCount < MAXIMUM_PAGES_PER_RUN; pageCount += 1) {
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
      // The change log no longer reaches this cursor: start a full resync.
      hasRestarted = true;
      cursor = null;
      continue;
    }

    const shouldDropSyncedRows: boolean =
      (page.fullResync || cursor === null) && !hasDroppedSyncedRows;
    await gateDatabase.transaction(async (transaction) => {
      if (shouldDropSyncedRows) {
        await guardRepository.clearSyncedRows(transaction);
      }
      for (const change of page.changes) {
        await applyChange(transaction, change);
      }
      // The cursor commits with the page it belongs to.
      await metaRepository.set(
        transaction,
        "guard_directory_cursor",
        page.nextCursor,
      );
      await metaRepository.set(
        transaction,
        "clock_offset_ms",
        adoptServerTime(page.serverTime),
      );
    });
    hasDroppedSyncedRows = hasDroppedSyncedRows || shouldDropSyncedRows;
    cursor = page.nextCursor;
    if (!page.hasMore) {
      return;
    }
  }
}

let syncInProgress: Promise<GuardDirectorySyncResult> | null = null;

async function runGuardDirectorySync(): Promise<GuardDirectorySyncResult> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return "failed";
  }
  const deviceStore = useDeviceStore.getState();
  deviceStore.update({ isSyncing: true });
  try {
    const pickerItems = await guardApi.listGuards();
    await pullGuardCollections();
    const syncedAt = new Date(trustedNow()).toISOString();
    await gateDatabase.transaction(async (transaction) => {
      await guardRepository.replacePickerList(
        transaction,
        pickerItems,
        lagosDayKey(syncedAt),
      );
      await metaRepository.set(transaction, "last_sync_at", syncedAt);
    });
    deviceStore.update({
      isSyncing: false,
      connectivity: "online",
      lastSyncAt: syncedAt,
    });
    return "synced";
  } catch (thrownValue) {
    const isOffline =
      thrownValue instanceof AppError && thrownValue.isNetworkError;
    deviceStore.update({
      isSyncing: false,
      connectivity: isOffline ? "offline" : "online",
    });
    return isOffline ? "offline" : "failed";
  }
}

/** One run at a time; a second caller shares the run in flight. */
export function syncGuardDirectory(): Promise<GuardDirectorySyncResult> {
  syncInProgress ??= runGuardDirectorySync().finally(() => {
    syncInProgress = null;
  });
  return syncInProgress;
}
