/**
 * Design preview of 184 · Houses & units — import units: whatever file is
 * chosen, the check answers the artboard's job ("palm-estate-units.xlsx",
 * 92 rows: 84 ready, 6 already exist, 2 need fixing). The job is kept in
 * memory so `?job=` restores it and "Import 84 units" finishes it; no
 * unit is added to the preview list.
 */
import type { ApiError } from "./client/request";
import type {
  UnitImportCommitResponse,
  UnitImportJob,
} from "./interfaces/unit-imports";
import type { PreviewResult } from "./people-preview";

const PREVIEW_JOB_ID = "00000000-0000-4000-8000-0000001a9b01";
const PREVIEW_FILE_ID = "00000000-0000-4000-8000-0000001a9f01";

/** The template's columns (estate PRD 6.8). */
const TEMPLATE_COLUMNS = [
  "Unit label",
  "Type",
  "Block",
  "Street",
  "Bedrooms",
  "Parking spaces",
  "Service charge band",
  "Landlord name",
  "Landlord phone",
];

const JOB_NOT_FOUND: ApiError = {
  status: 404,
  code: "NOT_FOUND",
  message: "That import was not found.",
};

function artboardJob(): UnitImportJob {
  return {
    id: PREVIEW_JOB_ID,
    status: "CHECKED",
    rowsTotal: 92,
    ready: 84,
    existing: 6,
    invalid: 2,
    problems: [
      {
        rowNo: 41,
        unitLabel: "Flat 7, Block D",
        messages: ["Street is missing"],
      },
      {
        rowNo: 77,
        unitLabel: "House 9A",
        messages: ["Bedrooms must be a number"],
      },
    ],
    fileName: "palm-estate-units.xlsx",
    sizeBytes: 18 * 1024,
  };
}

let previewJob: UnitImportJob = artboardJob();

export function previewUploadedFileId(): string {
  return PREVIEW_FILE_ID;
}

/** A new upload starts a new check of the same sample rows. */
export function previewCreateUnitImport(): UnitImportJob {
  previewJob = artboardJob();
  return previewJob;
}

export function previewUnitImport(jobId: string): PreviewResult<UnitImportJob> {
  return jobId === previewJob.id
    ? { data: previewJob }
    : { error: JOB_NOT_FOUND };
}

export function previewCommitUnitImport(
  jobId: string,
): PreviewResult<UnitImportCommitResponse> {
  if (jobId !== previewJob.id) {
    return { error: JOB_NOT_FOUND };
  }
  previewJob = {
    ...previewJob,
    status: "IMPORTED",
    imported: previewJob.ready,
  };
  return { data: { imported: previewJob.ready } };
}

/** The preview's template: the column headings as a CSV file. */
export function previewUnitImportTemplate(): Blob {
  return new Blob([`${TEMPLATE_COLUMNS.join(",")}\n`], { type: "text/csv" });
}
