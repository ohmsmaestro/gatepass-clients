import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type { PreviewResult } from "./people-preview";
import {
  previewLiftAccessSuspension,
  previewPauseGateAccess,
  previewResidentDetail,
  previewResidentList,
} from "./residents-preview";
import type {
  AccessSuspension,
  AccessSuspensionCreate,
  AccessSuspensionCreateResponse,
  ResidentDetail,
  ResidentListQuery,
  ResidentListResponse,
} from "@/api/interfaces/residents";

/** Rows a page of the residents list holds; the platform's default. */
export const RESIDENTS_PAGE_SIZE = 25;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/**
 * The residents directory by tab: households (one row per tenancy), staff
 * and drivers, paused, ended. People & units roles (`x-roles`). Read-only:
 * the estate cannot add or edit a resident.
 */
function getResidentsApi(residentListQuery: ResidentListQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewResidentList(residentListQuery));
  }
  return handleRequest<ResidentListResponse>(() =>
    clientRequest().get("estate/residents", {
      params: {
        tab: residentListQuery.tab,
        streetId: residentListQuery.streetId || undefined,
        q: residentListQuery.search.trim() || undefined,
        page: residentListQuery.page,
        size: RESIDENTS_PAGE_SIZE,
      },
    }),
  );
}

/**
 * One household by its tenancy. Rent is `rentStatus`, `overdueDays` and
 * `paidUntil` only; household phones are masked by the platform.
 */
function getResidentApi({ tenancyId }: { tenancyId: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewResidentDetail(tenancyId));
  }
  return handleRequest<ResidentDetail>(() =>
    clientRequest().get(`estate/residents/${encodeURIComponent(tenancyId)}`),
  );
}

/**
 * Pauses a household's gate access: its passes stop working and staff
 * cannot enter; the residents themselves still come home.
 * `ACCESS_ALREADY_PAUSED` when someone else paused it first.
 */
function pauseGateAccessApi({
  unitId,
  ...suspensionRequest
}: AccessSuspensionCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewPauseGateAccess({ unitId, ...suspensionRequest }),
    );
  }
  return handleRequest<AccessSuspensionCreateResponse>(() =>
    clientRequest().post(
      `estate/units/${encodeURIComponent(unitId)}/access-suspensions`,
      suspensionRequest,
    ),
  );
}

/** Lifts a pause: passes that are still in date work again. */
function resumeGateAccessApi(suspensionId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewLiftAccessSuspension(suspensionId));
  }
  return handleRequest<AccessSuspension>(() =>
    clientRequest().post(
      `estate/access-suspensions/${encodeURIComponent(suspensionId)}/lift`,
    ),
  );
}

export {
  getResidentsApi,
  getResidentApi,
  pauseGateAccessApi,
  resumeGateAccessApi,
};
