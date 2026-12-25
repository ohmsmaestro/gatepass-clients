import { formatFileSize, plural } from "@gatepass/core";
import type { ApiError } from "@/api/client/request";
import type { UnitImportJob } from "@/api/interfaces/unit-imports";
import { NO_PERMISSION_MESSAGE, isAccessDeniedError } from "./conflict";

/** The steps of 184 · Houses & units — import units, in order. */
export const IMPORT_STEPS = ["Upload", "Check", "Import"] as const;
export const UPLOAD_STEP = 0;
export const CHECK_STEP = 1;
export const IMPORT_STEP = 2;

/** Estate PRD 6.8: `.xlsx` or `.csv`, up to 2,000 rows and 5 MB. */
export const IMPORT_FILE_EXTENSIONS = [".xlsx", ".csv"];
export const IMPORT_FILE_ACCEPT = IMPORT_FILE_EXTENSIONS.join(",");
const IMPORT_FILE_SIZE_LIMIT_BYTES = 5 * 1024 * 1024;

export const WRONG_FILE_TYPE_MESSAGE = "Use an .xlsx or .csv file.";
export const TOO_MANY_ROWS_MESSAGE =
  "This file has more than 2,000 rows. Split it and import in parts.";
export const UNREADABLE_FILE_MESSAGE =
  "We couldn’t read this file. Start from the template.";
/** Not designed: the size limit of estate PRD 6.8 in the page's words. */
export const FILE_TOO_LARGE_MESSAGE =
  "This file is larger than 5 MB. Split it and import in parts.";
/** Not designed: the platform has no import endpoint yet (404). */
export const IMPORT_NOT_AVAILABLE_MESSAGE =
  "Importing a spreadsheet isn’t available yet. Add units one by one for now.";

/** What is wrong with a chosen file before it is sent, or `null`. */
export function importFileProblem(file: File): string | null {
  const fileName = file.name.toLowerCase();
  if (
    !IMPORT_FILE_EXTENSIONS.some((extension) => fileName.endsWith(extension))
  ) {
    return WRONG_FILE_TYPE_MESSAGE;
  }
  return file.size > IMPORT_FILE_SIZE_LIMIT_BYTES
    ? FILE_TOO_LARGE_MESSAGE
    : null;
}

/** The step 1 message for a refused upload or check. */
export function importErrorMessage(error: ApiError): string {
  switch (error.code) {
    case "FILE_TYPE_NOT_ALLOWED":
      return WRONG_FILE_TYPE_MESSAGE;
    case "FILE_TOO_LARGE":
      return FILE_TOO_LARGE_MESSAGE;
    case "IMPORT_TOO_MANY_ROWS":
      return TOO_MANY_ROWS_MESSAGE;
    case "IMPORT_FILE_INVALID":
      return UNREADABLE_FILE_MESSAGE;
    default:
      break;
  }
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return IMPORT_NOT_AVAILABLE_MESSAGE;
  }
  return error.message;
}

/** "92 rows · 18 KB"; the size is left out when it is not known. */
export function importFileMeta(
  rowsTotal: number | null,
  sizeBytes: number | null,
): string {
  return [
    rowsTotal === null ? null : plural(rowsTotal, "row"),
    sizeBytes === null ? null : formatFileSize(sizeBytes),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "6 skipped · 2 not imported" under "84 units added". */
export function importResultDetail(importJob: UnitImportJob): string {
  return `${importJob.existing} skipped · ${importJob.invalid} not imported`;
}

/** Whether the platform is still working on the job, so it is polled. */
export function isImportJobPending(importJob: UnitImportJob): boolean {
  return importJob.status === "UPLOADED" || importJob.status === "IMPORTING";
}
