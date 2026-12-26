import { type GatepassApiClient, type Schema, AppError } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The gate requests as plain functions over the typed client; the hooks
 * wrap them with the query cache. Each acts in the active home
 * (`X-Tenancy-Id`) and throws `AppError` when the platform refuses.
 */
export type WalkInRequest = Schema<"TenantWalkInRequest">;
export type Visit = Schema<"TenantVisit">;
export type VisitPage = Schema<"TenantVisitListResponse">;
export type VisitCategory = Visit["category"];
export type VisitExportFormat = "PDF" | "CSV";
export type ExportJob = Schema<"TenantExportJob">;

export const VISITS_PER_PAGE = 25;

/** A page with nothing on it: what the log shows while the platform has no visits to give. */
export const EMPTY_VISIT_PAGE: VisitPage = {
  items: [],
  nextCursor: null,
  stats: { thisWeek: 0, onSiteNow: 0, deniedThisWeek: 0 },
};

function isNotFound(thrownValue: unknown): boolean {
  return (
    thrownValue instanceof AppError &&
    (thrownValue.status === 404 || thrownValue.code === "NOT_FOUND")
  );
}

/** One walk-in request as the resident sees it: `GET /tenant/walk-in-requests/{id}`. */
export async function fetchWalkInRequest(
  apiClient: GatepassApiClient,
  walkInRequestId: string,
): Promise<WalkInRequest> {
  const { data: walkInRequest } = await apiClient.GET(
    "/tenant/walk-in-requests/{id}",
    { params: { header: tenancyHeader(), path: { id: walkInRequestId } } },
  );
  if (!walkInRequest) {
    throw new Error("The walk-in request answer was empty.");
  }
  return walkInRequest;
}

/**
 * One page of the visit log: `GET /tenant/visits?category=`. When the
 * platform has no log for the home (`404 NOT_FOUND`) the page is empty,
 * so the screen shows "No visits yet" instead of an error.
 */
export async function fetchVisitPage(
  apiClient: GatepassApiClient,
  category: VisitCategory | undefined,
  cursor?: string,
): Promise<VisitPage> {
  try {
    const { data: visitPage } = await apiClient.GET("/tenant/visits", {
      params: {
        header: tenancyHeader(),
        query: { category, cursor, limit: VISITS_PER_PAGE },
      },
    });
    return visitPage ?? EMPTY_VISIT_PAGE;
  } catch (thrownValue) {
    if (isNotFound(thrownValue)) {
      return EMPTY_VISIT_PAGE;
    }
    throw thrownValue;
  }
}

/** Starts the download of the log: `POST /tenant/visits/export`. Answers the job to poll. */
export async function startVisitExport(
  apiClient: GatepassApiClient,
  format: VisitExportFormat,
): Promise<string> {
  const { data: exportStarted } = await apiClient.POST(
    "/tenant/visits/export",
    { params: { header: tenancyHeader() }, body: { format } },
  );
  if (!exportStarted) {
    throw new Error("The export answer was empty.");
  }
  return exportStarted.id;
}

/** The state of an export job: `GET /tenant/exports/{id}`; `url` once it is `READY`. */
export async function fetchExportJob(
  apiClient: GatepassApiClient,
  exportJobId: string,
): Promise<ExportJob> {
  const { data: exportJob } = await apiClient.GET("/tenant/exports/{id}", {
    params: { header: tenancyHeader(), path: { id: exportJobId } },
  });
  if (!exportJob) {
    throw new Error("The export job answer was empty.");
  }
  return exportJob;
}
