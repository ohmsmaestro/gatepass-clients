import type { ApiError } from "@/api/client/request";

/** What the console may upload: `EstateFileCreateRequest.purpose`. */
export type FileUploadPurpose = "IMPORT" | "PROFILE_PHOTO";

interface FileRule {
  /** Lower-case file-name endings that are accepted. */
  extensions: readonly string[];
  sizeLimitBytes: number;
  wrongTypeMessage: string;
  tooLargeMessage: string;
}

const BYTES_PER_MEGABYTE = 1024 * 1024;

/** Estate SYSTEM_DESIGN section 13: import ≤ 5 MB, photo ≤ 2 MB. */
const FILE_RULES: Record<FileUploadPurpose, FileRule> = {
  IMPORT: {
    extensions: [".xlsx", ".csv"],
    sizeLimitBytes: 5 * BYTES_PER_MEGABYTE,
    wrongTypeMessage: "Use an .xlsx or .csv file.",
    tooLargeMessage:
      "This file is larger than 5 MB. Split it and import in parts.",
  },
  PROFILE_PHOTO: {
    extensions: [".jpg", ".jpeg", ".png"],
    sizeLimitBytes: 2 * BYTES_PER_MEGABYTE,
    wrongTypeMessage: "Use a JPG or PNG photo.",
    tooLargeMessage: "This photo is larger than 2 MB. Choose a smaller one.",
  },
};

/** The `accept` attribute of a file input for this purpose. */
export function fileAcceptFor(purpose: FileUploadPurpose): string {
  return FILE_RULES[purpose].extensions.join(",");
}

/**
 * Checks a chosen file before any request is made (EST-019). The answer
 * carries the platform's own codes, `FILE_TYPE_NOT_ALLOWED` and
 * `FILE_TOO_LARGE`, so a page handles a file refused here and one refused
 * by the platform the same way. `null` when the file may be sent.
 */
export function fileProblemOf(
  file: File,
  purpose: FileUploadPurpose,
): ApiError | null {
  const fileRule = FILE_RULES[purpose];
  const fileName = file.name.toLowerCase();
  if (!fileRule.extensions.some((extension) => fileName.endsWith(extension))) {
    return {
      code: "FILE_TYPE_NOT_ALLOWED",
      message: fileRule.wrongTypeMessage,
    };
  }
  if (file.size > fileRule.sizeLimitBytes) {
    return { code: "FILE_TOO_LARGE", message: fileRule.tooLargeMessage };
  }
  return null;
}
