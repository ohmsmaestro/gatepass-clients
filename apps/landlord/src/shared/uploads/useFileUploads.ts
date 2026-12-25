import { type AppError, type Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import * as DocumentPicker from "expo-document-picker";
import { useCallback, useEffect, useRef, useState } from "react";
import { toAppError } from "../api/errors";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../api/landlordProfile";

type FilePurpose = Schema<"LandlordCreateFileRequest">["purpose"];

/** What the picker offers; the platform checks the type again. */
export type AcceptedFileKind = "pdf" | "image";

const MIME_TYPES: Record<AcceptedFileKind, readonly string[]> = {
  pdf: ["application/pdf"],
  image: ["image/jpeg", "image/png"],
};

/** 10 MB, the limit the design states for every file. */
export const MAXIMUM_UPLOAD_BYTES = 10 * 1024 * 1024;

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

/**
 * Files attached to a form (TICKETS LND-113): pick with the system picker,
 * check type and size on the phone, ask `POST /landlord/files` for an
 * upload slot, `PUT` the bytes to it, and keep the file id for the form's
 * request. A failed upload stays in the list with a retry; a removed file
 * is simply left out of the request.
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
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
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
      if (file.localUri === null || file.sizeBytes === null) {
        return;
      }
      updateFile(file.localId, { status: "uploading", failure: null });
      try {
        const { data: uploadSlot } = await apiClient.POST("/landlord/files", {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
          body: {
            purpose,
            contentType: file.contentType,
            sizeBytes: file.sizeBytes,
          },
        });
        if (!uploadSlot) {
          throw new Error("The upload answer was empty.");
        }
        // The bytes go straight to storage, with only the headers the slot names.
        const localFile = await fetch(file.localUri);
        const fileBytes = await localFile.blob();
        const storageAnswer = await fetch(uploadSlot.uploadUrl, {
          method: "PUT",
          headers: uploadSlot.headers,
          body: fileBytes,
        });
        if (!storageAnswer.ok) {
          throw new Error(`Storage answered ${storageAnswer.status}.`);
        }
        updateFile(file.localId, {
          status: "ready",
          fileId: uploadSlot.fileId,
        });
      } catch (thrownValue) {
        const isConnectionFailure =
          thrownValue instanceof TypeError &&
          /network/i.test(thrownValue.message);
        updateFile(file.localId, {
          status: "failed",
          failure: isConnectionFailure
            ? "OFFLINE"
            : failureFromError(toAppError(thrownValue)),
        });
      }
    },
    [apiClient, landlordProfileId, purpose, updateFile],
  );

  /** Opens the system picker and uploads what was chosen. */
  const pickFiles = useCallback(async () => {
    setPickFailure(null);
    const remainingCount = maximumCount - files.length;
    if (remainingCount <= 0) {
      setPickFailure("LIMIT_REACHED");
      return;
    }
    const acceptedTypes = acceptedKinds.flatMap(
      (acceptedKind) => MIME_TYPES[acceptedKind],
    );
    const pickResult = await DocumentPicker.getDocumentAsync({
      type: acceptedTypes,
      multiple: maximumCount > 1,
      copyToCacheDirectory: true,
    });
    if (pickResult.canceled) {
      return;
    }
    const pickedFiles: UploadedFile[] = [];
    let nextPickFailure: UploadFailure | null = null;
    for (const asset of pickResult.assets) {
      if (pickedFiles.length >= remainingCount) {
        nextPickFailure = "LIMIT_REACHED";
        break;
      }
      const contentType = asset.mimeType ?? "";
      if (!acceptedTypes.includes(contentType)) {
        nextPickFailure = "WRONG_TYPE";
        continue;
      }
      const sizeBytes = asset.size ?? 0;
      const isTooLarge = sizeBytes > MAXIMUM_UPLOAD_BYTES;
      pickedFiles.push({
        localId: nextLocalId(),
        fileName: asset.name,
        contentType,
        sizeBytes,
        localUri: asset.uri,
        status: isTooLarge ? "failed" : "uploading",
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
  }, [acceptedKinds, files.length, maximumCount, upload]);

  const retryFile = useCallback(
    (localId: string) => {
      const failedFile = files.find((file) => file.localId === localId);
      if (failedFile && failedFile.failure !== "TOO_LARGE") {
        void upload(failedFile);
      }
    },
    [files, upload],
  );

  const removeFile = useCallback((localId: string) => {
    setPickFailure(null);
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
    retryFile,
    removeFile,
    pickFailure,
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
