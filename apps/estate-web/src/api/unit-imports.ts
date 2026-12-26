import clientRequest from "./client";
import { type RequestResult, handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type { PreviewResult } from "./people-preview";
import {
  previewCommitUnitImport,
  previewCreateUnitImport,
  previewUnitImport,
  previewUnitImportTemplate,
} from "./unit-imports-preview";
import type {
  UnitImportCommit,
  UnitImportCommitResponse,
  UnitImportCreateRequest,
  UnitImportJob,
  UnitImportTemplate,
} from "@/api/interfaces/unit-imports";
import { fileNameOfContentDisposition } from "@/utils/functions/files";

/**
 * The name the template is saved under when the answer names none
 * (estate SYSTEM_DESIGN section 13). The platform sends the name in
 * `Content-Disposition`; without it the extension follows the
 * `Content-Type` of the answer (a CSV or a spreadsheet).
 */
const TEMPLATE_FILE_STEM = "gatepass-units-template";
const PREVIEW_TEMPLATE_FILE_NAME = `${TEMPLATE_FILE_STEM}.csv`;
const SPREADSHEET_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function templateFileNameOf(templateFile: Blob): string {
  return templateFile.type.startsWith(SPREADSHEET_CONTENT_TYPE)
    ? `${TEMPLATE_FILE_STEM}.xlsx`
    : `${TEMPLATE_FILE_STEM}.csv`;
}

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/**
 * The spreadsheet to start from: one row per unit with the columns the
 * check expects. People & units roles (`x-roles`).
 */
async function getUnitImportTemplateApi(): Promise<
  RequestResult<UnitImportTemplate>
> {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<UnitImportTemplate>({
      file: previewUnitImportTemplate(),
      fileName: PREVIEW_TEMPLATE_FILE_NAME,
    });
  }
  return handleRequest<UnitImportTemplate>(async () => {
    const templateResponse = await clientRequest().get<Blob>(
      "estate/unit-imports/template",
      { responseType: "blob" },
    );
    return {
      ...templateResponse,
      data: {
        file: templateResponse.data,
        fileName:
          fileNameOfContentDisposition(
            String(templateResponse.headers["content-disposition"] ?? ""),
          ) ?? templateFileNameOf(templateResponse.data),
      },
    };
  });
}

/**
 * Starts the check of an uploaded spreadsheet. Nothing is added: the job
 * says how many rows are ready, already exist or need fixing. `fileName`
 * is the file's own name, which the job then carries. The check runs in
 * this request, so the job normally comes back `CHECKED`.
 * `IMPORT_FILE_INVALID` and `IMPORT_TOO_MANY_ROWS` refuse the file.
 */
function createUnitImportApi(importRequest: UnitImportCreateRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewCreateUnitImport());
  }
  return handleRequest<UnitImportJob>(() =>
    clientRequest().post("estate/unit-imports", importRequest),
  );
}

/**
 * The job's state, with the file's name and size; polled while its
 * `status` is `UPLOADED` or `IMPORTING`. `imported` is set once it is done.
 */
function getUnitImportApi({ jobId }: { jobId: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewUnitImport(jobId));
  }
  return handleRequest<UnitImportJob>(() =>
    clientRequest().get(`estate/unit-imports/${encodeURIComponent(jobId)}`),
  );
}

/**
 * Adds the rows that are ready; rows that exist are skipped and rows that
 * need fixing are left out. `IMPORT_NOT_CHECKED` when the check has to be
 * run again first.
 */
function commitUnitImportApi({ jobId, idempotencyKey }: UnitImportCommit) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCommitUnitImport(jobId));
  }
  return handleRequest<UnitImportCommitResponse>(() =>
    clientRequest({}, { idempotencyKey }).post(
      `estate/unit-imports/${encodeURIComponent(jobId)}/commit`,
    ),
  );
}

export {
  getUnitImportTemplateApi,
  createUnitImportApi,
  getUnitImportApi,
  commitUnitImportApi,
};
