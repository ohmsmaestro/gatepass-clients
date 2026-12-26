import { formatFileSize } from "@gatepass/core";
import { FileRow } from "@gatepass/mobile-ui";
import { copy } from "../copy/en";
import type { UploadedFile, UploadFailure } from "./useFileUploads";

/** The words for a failed pick or upload. */
export function uploadFailureMessage(
  failure: UploadFailure,
  isPdfOnly = false,
): string {
  switch (failure) {
    case "TOO_LARGE":
      return copy.uploads.tooLarge;
    case "WRONG_TYPE":
      return isPdfOnly ? copy.uploads.wrongTypePdfOnly : copy.uploads.wrongType;
    case "LIMIT_REACHED":
      return copy.uploads.photoLimit;
    case "OFFLINE":
      return copy.states.offlineWrite;
    case "FAILED":
      return copy.uploads.failed;
  }
}

function fileTypeLabel(contentType: string): string {
  switch (contentType) {
    case "application/pdf":
      return copy.uploads.fileTypePdf;
    case "image/jpeg":
      return copy.uploads.fileTypeJpg;
    case "image/png":
      return copy.uploads.fileTypePng;
    default:
      return copy.uploads.fileTypeOther;
  }
}

interface UploadedFileRowProps {
  file: UploadedFile;
  /** After type and size: "your estate will check it", "visible to the tenant". */
  note?: string;
  isPdfOnly?: boolean;
  onRetryPress: () => void;
  onRemovePress: () => void;
}

/**
 * One attached file with its state: "PDF · 2.4 MB · …"; going up, with a
 * progress bar and "Cancel" (which stops the upload and drops the row); or
 * failed, with a retry.
 */
export function UploadedFileRow({
  file,
  note,
  isPdfOnly = false,
  onRetryPress,
  onRemovePress,
}: UploadedFileRowProps) {
  const detailParts = [
    file.contentType ? fileTypeLabel(file.contentType) : null,
    file.sizeBytes === null ? null : formatFileSize(file.sizeBytes),
    note ?? null,
  ].filter((detailPart): detailPart is string => detailPart !== null);
  const detail =
    file.status === "failed" && file.failure !== null
      ? uploadFailureMessage(file.failure, isPdfOnly)
      : file.status === "uploading"
        ? file.progress === null
          ? copy.uploads.uploading
          : copy.uploads.uploadingPercent(Math.round(file.progress * 100))
        : detailParts.join(" · ");
  return (
    <FileRow
      fileName={file.fileName}
      detail={detail}
      status={file.status}
      progress={file.progress ?? undefined}
      cancelLabel={copy.uploads.cancelUpload}
      onCancelPress={onRemovePress}
      removeAccessibilityLabel={copy.uploads.removeFile}
      onRemovePress={onRemovePress}
      retryLabel={copy.uploads.retry}
      onRetryPress={file.failure === "TOO_LARGE" ? undefined : onRetryPress}
    />
  );
}
