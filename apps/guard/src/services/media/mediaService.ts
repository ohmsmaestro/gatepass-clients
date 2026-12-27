import { type Schema, AppError } from "@gatepass/api-client";
import { guardApi } from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import {
  type MediaKind,
  type StoredMedia,
  attachMedia,
  discardMedia,
  insertMedia,
  purgeExpiredMedia,
  setMediaState,
} from "../../data/repositories/gateDesk";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { shouldPauseUploads } from "../../domain/telemetry/heartbeat";
import { trustedNow } from "../clock/trustedClock";
import { createUuidVersion7, loadDeviceCrypto } from "../crypto/ed25519";
import { useBatteryStore } from "../telemetry/deviceTelemetry";
import { deleteLocalFile } from "./localFiles";

/**
 * The photo and voice-note queue (SYSTEM_DESIGN section 12): a capture
 * becomes a `media_files` row at once, uploads through `POST /guard/files`
 * and the pre-signed slot when it can, and is forgotten after 30 days
 * whether it uploaded or not.
 *
 * The local file is deleted as soon as its upload is confirmed, when the
 * capture is thrown away, and by the 30-day purge (GRD-124).
 *
 * Not built here, because each needs a native module the app does not have
 * (`modules/gate-keystore`): the resize to 1280 px and AES-GCM at rest. The
 * camera writes captures to the app's cache directory.
 */
const RETENTION_MILLISECONDS = 30 * 86_400_000;
const UPLOADS_PER_CYCLE = 20;

const PURPOSE_BY_KIND: Record<
  MediaKind,
  Schema<"GuardCreateFileUploadRequest">["purpose"]
> = {
  GATE_PHOTO: "GATE_PHOTO",
  PLATE_PHOTO: "GATE_PHOTO",
  ID_PHOTO: "ID_PHOTO",
  INCIDENT_PHOTO: "EVIDENCE",
  VOICE_NOTE: "VOICE_NOTE",
};

/** `file://` in front of a path the camera or the recorder returned. */
export function fileUri(localPath: string): string {
  return /^[a-z]+:\/\//i.test(localPath) ? localPath : `file://${localPath}`;
}

/** The `photoRef` a gate event names its photo with. */
export function photoReference(mediaId: string): string {
  return `media:${mediaId}`;
}

/**
 * Saves a capture in the queue. Resolves the stored row, or `null` when
 * there is no database to hold it.
 */
export async function registerCapture(capture: {
  kind: MediaKind;
  localPath: string;
  contentType: string;
}): Promise<StoredMedia | null> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return null;
  }
  const deviceCrypto = await loadDeviceCrypto();
  const capturedAt = trustedNow();
  const mediaId = createUuidVersion7(deviceCrypto.randomBytes(16), capturedAt);
  const sizeBytes = await guardApi.localFileSize(fileUri(capture.localPath));
  await gateDatabase.transaction((transaction) =>
    insertMedia(transaction, {
      id: mediaId,
      kind: capture.kind,
      localPath: capture.localPath,
      contentType: capture.contentType,
      sizeBytes,
      capturedAtMilliseconds: capturedAt,
      deleteOnMilliseconds: capturedAt + RETENTION_MILLISECONDS,
    }),
  );
  return gateDesk.media(mediaId);
}

/** A photo that was retaken or a form that was abandoned. */
export async function discardCapture(mediaId: string | null): Promise<void> {
  if (mediaId === null) {
    return;
  }
  const media = gateDesk.media(mediaId);
  await getGateDatabase()?.transaction((transaction) =>
    discardMedia(transaction, mediaId),
  );
  if (media !== null) {
    await deleteLocalFile(media.localPath);
  }
}

/**
 * Deletes the local file of a capture the platform holds. Nothing happens
 * while the upload is not confirmed, so a file is never lost before it is
 * stored.
 */
export async function deleteUploadedFile(mediaId: string): Promise<void> {
  const media = gateDesk.media(mediaId);
  if (media === null || media.state !== "UPLOADED" || media.fileId === null) {
    return;
  }
  await deleteLocalFile(media.localPath);
}

/** Names what a capture belongs to, outside a gate action's own transaction. */
export async function attachCapture(
  mediaId: string,
  ownerKind: "EVENT" | "REQUEST" | "WALK_IN",
  ownerId: string,
): Promise<void> {
  await getGateDatabase()?.transaction((transaction) =>
    attachMedia(transaction, mediaId, ownerKind, ownerId),
  );
}

/**
 * Uploads one file now. Resolves the platform's file id; `null` when the
 * file is gone from the phone. Throws `AppError` when the upload failed (a
 * network error when there is no signal), leaving the row to be retried.
 *
 * The local file is deleted once the upload is confirmed. A caller that
 * still shows the picture (the walk-in form, until its request is
 * accepted) passes `keepLocalFile` and calls `deleteUploadedFile` itself.
 */
export async function uploadMedia(
  mediaId: string,
  options: { keepLocalFile?: boolean } = {},
): Promise<string | null> {
  const gateDatabase = getGateDatabase();
  const media = gateDesk.media(mediaId);
  if (gateDatabase === null || media === null || media.state === "PURGED") {
    return null;
  }
  if (media.state === "UPLOADED" && media.fileId !== null) {
    return media.fileId;
  }
  const localUri = fileUri(media.localPath);
  const sizeBytes = media.sizeBytes ?? (await guardApi.localFileSize(localUri));
  if (sizeBytes === null || sizeBytes === 0) {
    // The cache directory was cleared: there is nothing left to send.
    await gateDatabase.transaction((transaction) =>
      setMediaState(transaction, media.id, "PURGED"),
    );
    return null;
  }
  await gateDatabase.transaction((transaction) =>
    setMediaState(transaction, media.id, "UPLOADING"),
  );
  try {
    const slot = await guardApi.createFileUpload({
      purpose: PURPOSE_BY_KIND[media.kind],
      contentType: media.contentType,
      sizeBytes,
      ...(media.ownerKind === "EVENT" && media.ownerId !== null
        ? { eventId: media.ownerId }
        : {}),
      clientRef: photoReference(media.id),
    });
    await guardApi.uploadFileBytes(slot, localUri, media.contentType);
    await gateDatabase.transaction((transaction) =>
      setMediaState(transaction, media.id, "UPLOADED", slot.fileId),
    );
    if (options.keepLocalFile !== true) {
      await deleteLocalFile(media.localPath);
    }
    return slot.fileId;
  } catch (thrownValue) {
    await gateDatabase.transaction((transaction) =>
      setMediaState(transaction, media.id, "LOCAL"),
    );
    throw thrownValue;
  }
}

/** True while the gate event a photo belongs to has not been accepted. */
async function isWaitingForEvent(eventId: string): Promise<boolean> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return true;
  }
  const eventRows = await gateDatabase.transaction((transaction) =>
    transaction.query<{ state: string }>(
      "SELECT state FROM outbox_events WHERE event_id = ?",
      [eventId],
    ),
  );
  return eventRows[0]?.state === "PENDING";
}

let uploadInProgress: Promise<void> | null = null;

/**
 * After a sync cycle: uploads waiting files one at a time, oldest first.
 * Check-in photos wait for their event; a capture that belongs to nothing
 * yet (a form still open) waits for its form. Paused below 10 % battery
 * unless charging. A network failure ends the run; the next cycle resumes.
 */
export function uploadPendingMedia(): Promise<void> {
  uploadInProgress ??= runUploads().finally(() => {
    uploadInProgress = null;
  });
  return uploadInProgress;
}

async function runUploads(): Promise<void> {
  const battery = useBatteryStore.getState();
  if (shouldPauseUploads(battery.batteryPct, battery.isCharging)) {
    return;
  }
  for (const media of gateDesk.mediaToUpload(UPLOADS_PER_CYCLE)) {
    if (media.ownerId === null) {
      continue;
    }
    if (
      media.ownerKind === "EVENT" &&
      (await isWaitingForEvent(media.ownerId))
    ) {
      continue;
    }
    try {
      await uploadMedia(media.id);
    } catch (thrownValue) {
      if (thrownValue instanceof AppError && thrownValue.isNetworkError) {
        return;
      }
      // Refused: left for the next cycle; the 30-day purge ends it.
    }
  }
}

/** The daily purge, run with the sync housekeeping. */
export async function purgeOldMedia(): Promise<void> {
  const expiredPaths =
    (await getGateDatabase()?.transaction((transaction) =>
      purgeExpiredMedia(transaction, trustedNow()),
    )) ?? [];
  for (const expiredPath of expiredPaths) {
    await deleteLocalFile(expiredPath);
  }
}
