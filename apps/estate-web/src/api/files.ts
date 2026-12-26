import clientRequest from "./client";
import { type RequestResult, handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type { FileUploadSlot } from "@/api/interfaces/account";
import type { FileUploadPurpose } from "@/utils/functions/files";

export type { FileUploadPurpose };

export interface FileUpload {
  file: File;
  purpose: FileUploadPurpose;
  /** Called as the bytes leave the browser, 0–100. */
  onProgress?: (percent: number) => void;
}

export interface UploadedFile {
  fileId: string;
}

const NOT_ESTATE_SCOPED = { isEstateScoped: false };
const PREVIEW_FILE_ID = "00000000-0000-4000-8000-0000001a9f01";
const FULL_PERCENT = 100;
const FILE_PUT_TIMEOUT_MILLISECONDS = 120_000;

/** A browser may leave a spreadsheet's type empty: the extension decides. */
function contentTypeOf(file: File): string {
  if (file.type) {
    return file.type;
  }
  const fileName = file.name.toLowerCase();
  if (fileName.endsWith(".csv")) {
    return "text/csv";
  }
  return fileName.endsWith(".pdf")
    ? "application/pdf"
    : "application/octet-stream";
}

/**
 * Uploads a file in two calls: `POST /estate/files` answers a pre-signed
 * slot, then the bytes are `PUT` to the file store. The `fileId` is what
 * the next request names (`POST /estate/unit-imports`).
 * `FILE_TOO_LARGE` and `FILE_TYPE_NOT_ALLOWED` come from the first call.
 */
async function uploadFileApi({
  file,
  purpose,
  onProgress,
}: FileUpload): Promise<RequestResult<UploadedFile>> {
  if (IS_DESIGN_PREVIEW) {
    onProgress?.(FULL_PERCENT);
    return designPreviewResponse<UploadedFile>({ fileId: PREVIEW_FILE_ID });
  }
  const contentType = contentTypeOf(file);
  const [uploadSlot, slotError] = await handleRequest<FileUploadSlot>(() =>
    clientRequest().post("estate/files", {
      purpose,
      contentType,
      sizeBytes: file.size,
    }),
  );
  if (slotError) {
    return [null, slotError];
  }
  // The slot is on the file store, not the API: no cookies, no CSRF header.
  return handleRequest<UploadedFile>(async () => {
    const uploadResponse = await clientRequest(
      { baseURL: undefined, withCredentials: false, withXSRFToken: false },
      NOT_ESTATE_SCOPED,
    ).put(uploadSlot.uploadUrl, file, {
      headers: { "Content-Type": contentType, ...uploadSlot.headers },
      // A file on a slow line outlasts the default write timeout
      // (estate SYSTEM_DESIGN 14.2: 120 s for a file PUT).
      timeout: FILE_PUT_TIMEOUT_MILLISECONDS,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          onProgress?.(
            Math.round(
              (progressEvent.loaded / progressEvent.total) * FULL_PERCENT,
            ),
          );
        }
      },
    });
    return { ...uploadResponse, data: { fileId: uploadSlot.fileId } };
  });
}

export { uploadFileApi };
