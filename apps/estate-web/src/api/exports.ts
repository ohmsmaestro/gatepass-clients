import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type { ExportCreate, ExportJob } from "@/api/interfaces/exports";

/**
 * Export jobs: the platform builds the file and answers a short-lived
 * link. An export follows the visibility rules of the screen it comes
 * from, and is audited.
 */

/** Design preview: the job is ready at once, with no file behind it. */
function previewExportJob(exportRequest: ExportCreate): ExportJob {
  return {
    id: "00000000-0000-4000-8000-0000e4b0a701",
    kind: exportRequest.kind,
    format: exportRequest.format,
    status: "READY",
    fileId: null,
    url: null,
    expiresAt: null,
  };
}

/** Starts a job with the filters of the screen being exported. */
function createExportApi({ idempotencyKey, ...exportRequest }: ExportCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(
      previewExportJob({ idempotencyKey, ...exportRequest }),
    );
  }
  return handleRequest<ExportJob>(() =>
    clientRequest({}, { idempotencyKey }).post("estate/exports", exportRequest),
  );
}

/** The job's state; `url` is present once it is `READY`. */
function getExportApi(exportId: string) {
  return handleRequest<ExportJob>(() =>
    clientRequest().get(`estate/exports/${encodeURIComponent(exportId)}`),
  );
}

export { createExportApi, getExportApi };
