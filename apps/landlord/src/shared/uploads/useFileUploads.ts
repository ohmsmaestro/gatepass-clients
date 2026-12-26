import { type AppError, type Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useRef, useState } from "react";
import { toAppError } from "../api/errors";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../api/landlordProfile";
import {
  isHeicContentType,
  isImageContentType,
  prepareImageForUpload,
} from "./prepareImage";
import { analytics } from "../analytics/analytics";

type FilePurpose = Schema<"LandlordCreateFileRequest">["purpose"];

/** What the picker offers; the platform checks the type again. */
export type AcceptedFileKind = "pdf" | "image";

const MIME_TYPES: Record<AcceptedFileKind, readonly string[]> = {
  pdf: ["application/pdf"],
  image: ["image/jpeg", "image/png"],
};

/** 10 MB, the limit the design states for every file. */
export const MAXIMUM_UPLOAD_BYTES = 10 * 1024 * 1024;

/** The phone refused the camera or the photo library. */
export type UploadSourceProblem = "camera" | "library";

export type UploadFailure =
  "TOO_LARGE" | "WRONG_TYPE" | "LIMIT_REACHED" | "OFFLINE" | "FAILED";

export interface UploadedFile {
  /** Stable on the phone; not the platform's file id. */
  localId: string;
  fileName: string;
  contentType: string;
  /** `null` for a file that was saved earlier and is only known by id. */
  sizeBytes: number | null;
  /** On the phone, for a thumbnail; `null` for an earlier file. */
  localUri: string | null;
  status: "uploading" | "ready" | "failed";
  /** Share of the bytes sent, 0 to 1, while `uploading`; `null` otherwise. */
  progress: number | null;
  /** Set once the bytes are stored; this id goes into the form's request. */
  fileId: string | null;
  failure: UploadFailure | null;
}

interface FileUploadsOptions {
  purpose: FilePurpose;
  acceptedKinds: readonly AcceptedFileKind[];
  /** 1 for a single document, 10 for photos. */
  maximumCount: number;
  /** File ids already saved (editing): shown as ready, without a size. */
  initialFileIds?: readonly string[];
  /** Name shown for an earlier file, by position (one-based). */
  nameForSavedFile?: (position: number) => string;
}

function failureFromError(error: AppError): UploadFailure {
  if (error.code === "FILE_TOO_LARGE") {
    return "TOO_LARGE";
  }
  if (error.code === "FILE_TYPE_NOT_ALLOWED") {
    return "WRONG_TYPE";
  }
  return error.isNetworkError ? "OFFLINE" : "FAILED";
}

let localIdCounter = 0;
function nextLocalId(): string {
  localIdCounter += 1;
  return `upload-${localIdCounter}`;
}

/** Thrown inside an upload that the person cancelled; never shown. */
class UploadCancelledError extends Error {}

/** A file as a picker hands it over, before any check. */
interface PickedCandidate {
  fileName: string;
  contentType: string;
  /** `null` when the picker did not say; read from the file before upload. */
  sizeBytes: number | null;
  localUri: string;
}

/** The camera and the library hand over photos only, at full quality. */
const PHOTO_PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  quality: 1,
  exif: false,
};

function contentTypeOfPhoto(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType) {
    return asset.mimeType.toLowerCase();
  }
  if (/\.png$/i.test(asset.uri)) {
    return "image/png";
  }
  return /\.hei[cf]$/i.test(asset.uri) ? "image/heic" : "image/jpeg";
}

/**
 * `PUT`s the bytes to the pre-signed address with only the headers the
 * slot names. `XMLHttpRequest` is used because it reports how much has
 * been sent and can be aborted; `fetch` does neither on the phone.
 */
function putToStorage(options: {
  uploadUrl: string;
  headers: Record<string, string>;
  fileBytes: Blob;
  onProgress: (sentShare: number) => void;
  /** Hands back the function that aborts this request. */
  onStarted: (abort: () => void) => void;
}): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", options.uploadUrl);
    for (const [headerName, headerValue] of Object.entries(options.headers)) {
      request.setRequestHeader(headerName, headerValue);
    }
    request.upload.onprogress = (progressEvent) => {
      if (progressEvent.lengthComputable && progressEvent.total > 0) {
        options.onProgress(progressEvent.loaded / progressEvent.total);
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        resolve();
      } else {
        reject(new Error(`Storage answered ${request.status}.`));
      }
    };
    request.onerror = () => reject(new TypeError("Network request failed"));
    request.ontimeout = () =>
      reject(new TypeError("Network request timed out"));
    request.onabort = () => reject(new UploadCancelledError());
    options.onStarted(() => request.abort());
    request.send(options.fileBytes);
  });
}

/**
 * Files attached to a form (TICKETS LND-113): pick a document, take a
 * photo or choose one from the library; check type and size on the phone;
 * scale an image down to 2,000 pixels and turn a HEIC photo into a JPEG;
 * ask `POST /landlord/files` for an upload slot; `PUT` the bytes to it
 * with progress; and keep the file id for the form's request. An upload
 * can be cancelled while it runs; a failed one stays in the list with a
 * retry; a removed file is simply left out of the request.
 */
export function useFileUploads({
  purpose,
  acceptedKinds,
  maximumCount,
  initialFileIds,
  nameForSavedFile,
}: FileUploadsOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const [files, setFiles] = useState<UploadedFile[]>([]);
  /** A problem with the last pick that belongs to no row (too many, wrong type). */
  const [pickFailure, setPickFailure] = useState<UploadFailure | null>(null);
  /** The camera or the photo library was refused on the last try. */
  const [sourceProblem, setSourceProblem] =
    useState<UploadSourceProblem | null>(null);
  const isMounted = useRef(true);
  /** Uploads that were cancelled or removed while running, by local id. */
  const cancelledLocalIds = useRef(new Set<string>());
  /** The abort of each `PUT` in flight, by local id. */
  const abortByLocalId = useRef(new Map<string, () => void>());
  useEffect(() => {
    isMounted.current = true;
    const runningAborts = abortByLocalId.current;
    return () => {
      isMounted.current = false;
      // Leaving the form stops what is still going up.
      for (const abort of runningAborts.values()) {
        abort();
      }
      runningAborts.clear();
    };
  }, []);

  // Editing: the saved files appear once, when the record has loaded.
  const hasSeededSavedFiles = useRef(false);
  useEffect(() => {
    if (hasSeededSavedFiles.current || initialFileIds === undefined) {
      return;
    }
    hasSeededSavedFiles.current = true;
    setFiles((currentFiles) => [
      ...initialFileIds.map((fileId, filePosition) => ({
        localId: nextLocalId(),
        fileName: nameForSavedFile?.(filePosition + 1) ?? fileId,
        contentType: "",
        sizeBytes: null,
        localUri: null,
        status: "ready" as const,
        progress: null,
        fileId,
        failure: null,
      })),
      ...currentFiles,
    ]);
  }, [initialFileIds, nameForSavedFile]);

  const updateFile = useCallback(
    (localId: string, changes: Partial<UploadedFile>) => {
      if (!isMounted.current) {
        return;
      }
      setFiles((currentFiles) =>
        currentFiles.map((file) =>
          file.localId === localId ? { ...file, ...changes } : file,
        ),
      );
    },
    [],
  );

  const upload = useCallback(
    async (file: UploadedFile) => {
      if (file.localUri === null) {
        return;
      }
      const { localId } = file;
      cancelledLocalIds.current.delete(localId);
      const stopIfCancelled = () => {
        if (cancelledLocalIds.current.has(localId)) {
          throw new UploadCancelledError();
        }
      };
      updateFile(localId, { status: "uploading", progress: 0, failure: null });
      try {
        // An image is scaled down (and a HEIC photo converted) first, so
        // the slot is asked for with the type and size that are sent.
        let prepared = {
          localUri: file.localUri,
          contentType: file.contentType,
          sizeBytes: file.sizeBytes,
          fileName: file.fileName,
        };
        if (isImageContentType(file.contentType)) {
          prepared = await prepareImageForUpload(prepared);
          stopIfCancelled();
          updateFile(localId, prepared);
        }
        const localFile = await fetch(prepared.localUri);
        const fileBytes = await localFile.blob();
        const sizeBytes = prepared.sizeBytes ?? fileBytes.size;
        if (sizeBytes > MAXIMUM_UPLOAD_BYTES) {
          updateFile(localId, {
            sizeBytes,
            status: "failed",
            progress: null,
            failure: "TOO_LARGE",
          });
          return;
        }
        stopIfCancelled();
        const { data: uploadSlot } = await apiClient.POST("/landlord/files", {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
          body: { purpose, contentType: prepared.contentType, sizeBytes },
        });
        if (!uploadSlot) {
          throw new Error("The upload answer was empty.");
        }
        stopIfCancelled();
        let lastShownPercent = 0;
        await putToStorage({
          uploadUrl: uploadSlot.uploadUrl,
          headers: uploadSlot.headers,
          fileBytes,
          onProgress(sentShare) {
            // One render per whole percent, not one per network chunk.
            const percent = Math.floor(sentShare * 100);
            if (percent > lastShownPercent) {
              lastShownPercent = percent;
              updateFile(localId, { progress: percent / 100 });
            }
          },
          onStarted(abort) {
            abortByLocalId.current.set(localId, abort);
          },
        });
        if (purpose === "PROOF") {
          analytics.track("lnd_proof_uploaded", {
            content_type: prepared.contentType,
          });
        }
        updateFile(localId, {
          sizeBytes,
          status: "ready",
          progress: null,
          fileId: uploadSlot.fileId,
        });
      } catch (thrownValue) {
        if (thrownValue instanceof UploadCancelledError) {
          // The row is already gone.
          return;
        }
        const isConnectionFailure =
          thrownValue instanceof TypeError &&
          /network/i.test(thrownValue.message);
        updateFile(localId, {
          status: "failed",
          progress: null,
          failure: isConnectionFailure
            ? "OFFLINE"
            : failureFromError(toAppError(thrownValue)),
        });
      } finally {
        abortByLocalId.current.delete(localId);
      }
    },
    [apiClient, landlordProfileId, purpose, updateFile],
  );

  /** Checks what a picker handed over, adds the rows and starts the uploads. */
  const addPickedFiles = useCallback(
    (candidates: readonly PickedCandidate[], remainingCount: number) => {
      const acceptedTypes = acceptedKinds.flatMap(
        (acceptedKind) => MIME_TYPES[acceptedKind],
      );
      const acceptsPhotos = acceptedKinds.includes("image");
      const pickedFiles: UploadedFile[] = [];
      let nextPickFailure: UploadFailure | null = null;
      for (const candidate of candidates) {
        if (pickedFiles.length >= remainingCount) {
          nextPickFailure = "LIMIT_REACHED";
          break;
        }
        const isAccepted =
          acceptedTypes.includes(candidate.contentType) ||
          // Photos may also be HEIC; they are sent as JPEG.
          (acceptsPhotos && isHeicContentType(candidate.contentType));
        if (!isAccepted) {
          nextPickFailure = "WRONG_TYPE";
          continue;
        }
        // An image is measured after it is scaled down; a document now.
        const isTooLarge =
          !isImageContentType(candidate.contentType) &&
          (candidate.sizeBytes ?? 0) > MAXIMUM_UPLOAD_BYTES;
        pickedFiles.push({
          localId: nextLocalId(),
          fileName: candidate.fileName,
          contentType: candidate.contentType,
          sizeBytes: candidate.sizeBytes,
          localUri: candidate.localUri,
          status: isTooLarge ? "failed" : "uploading",
          progress: isTooLarge ? null : 0,
          fileId: null,
          failure: isTooLarge ? "TOO_LARGE" : null,
        });
      }
      setPickFailure(nextPickFailure);
      if (pickedFiles.length === 0) {
        return;
      }
      setFiles((currentFiles) => [...currentFiles, ...pickedFiles]);
      for (const pickedFile of pickedFiles) {
        if (pickedFile.status === "uploading") {
          void upload(pickedFile);
        }
      }
    },
    [acceptedKinds, upload],
  );

  /** How many more files fit; says so on the form when none does. */
  const readRemainingCount = useCallback((): number => {
    setPickFailure(null);
    setSourceProblem(null);
    const remainingCount = maximumCount - files.length;
    if (remainingCount <= 0) {
      setPickFailure("LIMIT_REACHED");
    }
    return remainingCount;
  }, [files.length, maximumCount]);

  /** Opens the system document picker and uploads what was chosen. */
  const pickFiles = useCallback(async () => {
    const remainingCount = readRemainingCount();
    if (remainingCount <= 0) {
      return;
    }
    const pickResult = await DocumentPicker.getDocumentAsync({
      type: acceptedKinds.flatMap((acceptedKind) => MIME_TYPES[acceptedKind]),
      multiple: maximumCount > 1,
      copyToCacheDirectory: true,
    });
    if (pickResult.canceled) {
      return;
    }
    addPickedFiles(
      pickResult.assets.map((asset) => ({
        fileName: asset.name,
        contentType: (asset.mimeType ?? "").toLowerCase(),
        sizeBytes: asset.size ?? null,
        localUri: asset.uri,
      })),
      remainingCount,
    );
  }, [acceptedKinds, addPickedFiles, maximumCount, readRemainingCount]);

  const addPhotos = useCallback(
    (pickResult: ImagePicker.ImagePickerResult, remainingCount: number) => {
      if (pickResult.canceled) {
        return;
      }
      addPickedFiles(
        pickResult.assets.map((asset, assetPosition) => ({
          fileName:
            asset.fileName ?? `photo-${files.length + assetPosition + 1}.jpg`,
          contentType: contentTypeOfPhoto(asset),
          sizeBytes: asset.fileSize ?? null,
          localUri: asset.uri,
        })),
        remainingCount,
      );
    },
    [addPickedFiles, files.length],
  );

  /** "Take photo": asks for the camera, opens it and uploads the picture. */
  const takePhoto = useCallback(async () => {
    const remainingCount = readRemainingCount();
    if (remainingCount <= 0) {
      return;
    }
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setSourceProblem("camera");
      return;
    }
    addPhotos(
      await ImagePicker.launchCameraAsync(PHOTO_PICKER_OPTIONS),
      remainingCount,
    );
  }, [addPhotos, readRemainingCount]);

  /** "Photo library": asks for the photos, opens the library and uploads the choice. */
  const chooseFromLibrary = useCallback(async () => {
    const remainingCount = readRemainingCount();
    if (remainingCount <= 0) {
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setSourceProblem("library");
      return;
    }
    addPhotos(
      await ImagePicker.launchImageLibraryAsync({
        ...PHOTO_PICKER_OPTIONS,
        allowsMultipleSelection: maximumCount > 1,
        selectionLimit: maximumCount > 1 ? remainingCount : 1,
      }),
      remainingCount,
    );
  }, [addPhotos, maximumCount, readRemainingCount]);

  const retryFile = useCallback(
    (localId: string) => {
      const failedFile = files.find((file) => file.localId === localId);
      if (failedFile && failedFile.failure !== "TOO_LARGE") {
        void upload(failedFile);
      }
    },
    [files, upload],
  );

  /** Takes a file off the form; one that is still going up is stopped. */
  const removeFile = useCallback((localId: string) => {
    setPickFailure(null);
    cancelledLocalIds.current.add(localId);
    abortByLocalId.current.get(localId)?.();
    setFiles((currentFiles) =>
      currentFiles.filter((file) => file.localId !== localId),
    );
  }, []);

  const readyFileIds = files.flatMap((file) =>
    file.status === "ready" && file.fileId !== null ? [file.fileId] : [],
  );

  return {
    files,
    pickFiles,
    takePhoto,
    chooseFromLibrary,
    /** Photos are accepted, so the camera and the library are offered. */
    offersPhotoSources: acceptedKinds.includes("image"),
    /** Documents (PDF) are accepted. */
    offersDocuments: acceptedKinds.includes("pdf"),
    retryFile,
    removeFile,
    /** "Cancel" on a row that is going up: stops the upload and drops the row. */
    cancelFile: removeFile,
    pickFailure,
    sourceProblem,
    /** Ids to send with the form, in the order shown. */
    readyFileIds,
    /** A file is still going up: the form waits. */
    isUploading: files.some((file) => file.status === "uploading"),
    /** A file failed and was not removed: the form asks to retry or remove it. */
    hasFailedFile: files.some((file) => file.status === "failed"),
    canAddMore: files.length < maximumCount,
  };
}

export type FileUploads = ReturnType<typeof useFileUploads>;
