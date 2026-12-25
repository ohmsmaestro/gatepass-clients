import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import {
  previewCreateLevy,
  previewLevyDetail,
  previewLevyLines,
  previewLevyList,
  previewLevyPreview,
  previewLevySummary,
  previewSettlements,
  previewUpdateLevyDueDate,
} from "./levies-preview";
import type { PreviewResult } from "./people-preview";
import type {
  Levy,
  LevyCreate,
  LevyCreateResponse,
  LevyDetail,
  LevyDueDateUpdate,
  LevyLineListResponse,
  LevyLineQuery,
  LevyListQuery,
  LevyListResponse,
  LevyPreviewRequest,
  LevyPreviewResponse,
  LevySummary,
  SettlementListResponse,
} from "@/api/interfaces/levies";

/** Rows a page of bills, lines or settlements holds; the platform's default. */
export const LEVIES_PAGE_SIZE = 25;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/**
 * The money hub's cards and latest payments (192). Money roles
 * (`x-roles`). Service charge and levies only: rent never appears.
 */
function getLevySummaryApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewLevySummary());
  }
  return handleRequest<LevySummary>(() =>
    clientRequest().get("estate/levies/summary"),
  );
}

/** The estate's bills by tab: still collecting, or complete. */
function getLeviesApi(levyListQuery: LevyListQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewLevyList(levyListQuery));
  }
  return handleRequest<LevyListResponse>(() =>
    clientRequest().get("estate/levies", {
      params: {
        status: levyListQuery.status,
        page: levyListQuery.page,
        size: LEVIES_PAGE_SIZE,
      },
    }),
  );
}

/**
 * What a levy would bill before it is billed: units, the tenant and
 * landlord split, the total and the account it settles into (194).
 */
function previewLevyApi(previewRequest: LevyPreviewRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewLevyPreview(previewRequest));
  }
  return handleRequest<LevyPreviewResponse>(() =>
    clientRequest().post("estate/levies/preview", previewRequest),
  );
}

/**
 * Bills a levy at once: one line per unit, in every resident's Bills.
 * The `Idempotency-Key` makes a repeated click or retry bill once.
 * `LEVY_DUE_DATE_PAST`, `LEVY_NO_UNITS`, `SETTLEMENT_ACCOUNT_REQUIRED`.
 */
function createLevyApi({ idempotencyKey, ...createRequest }: LevyCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateLevy(createRequest));
  }
  return handleRequest<LevyCreateResponse>(() =>
    clientRequest({}, { idempotencyKey }).post("estate/levies", createRequest),
  );
}

/** One bill with its collection figures (193). */
function getLevyApi({ levyId }: { levyId: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewLevyDetail(levyId));
  }
  return handleRequest<LevyDetail>(() =>
    clientRequest().get(`estate/levies/${encodeURIComponent(levyId)}`),
  );
}

/** The per-unit lines of a bill by tab, street and search. */
function getLevyLinesApi(levyLineQuery: LevyLineQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewLevyLines(levyLineQuery));
  }
  return handleRequest<LevyLineListResponse>(() =>
    clientRequest().get(
      `estate/levies/${encodeURIComponent(levyLineQuery.levyId)}/lines`,
      {
        params: {
          tab: levyLineQuery.tab,
          streetId: levyLineQuery.streetId || undefined,
          q: levyLineQuery.search.trim() || undefined,
          page: levyLineQuery.page,
          size: LEVIES_PAGE_SIZE,
        },
      },
    ),
  );
}

/**
 * Moves a bill's due date; its reminders move with it. `If-Match` carries
 * the `version` the modal was opened with. `LEVY_COMPLETE` once every
 * line is paid.
 */
function updateLevyDueDateApi({ levyId, version, dueOn }: LevyDueDateUpdate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewUpdateLevyDueDate({ levyId, version, dueOn }),
    );
  }
  return handleRequest<Levy>(() =>
    clientRequest({ headers: { "If-Match": String(version) } }).patch(
      `estate/levies/${encodeURIComponent(levyId)}`,
      { dueOn },
    ),
  );
}

/**
 * Settlements to the estate's own account in a month (`YYYY-MM`).
 * Landlord settlements are never returned to the estate.
 */
function getSettlementsApi({ month }: { month: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewSettlements(month));
  }
  return handleRequest<SettlementListResponse>(() =>
    clientRequest().get("estate/settlements", {
      params: { month, page: 1, size: LEVIES_PAGE_SIZE },
    }),
  );
}

export {
  getLevySummaryApi,
  getLeviesApi,
  previewLevyApi,
  createLevyApi,
  getLevyApi,
  getLevyLinesApi,
  updateLevyDueDateApi,
  getSettlementsApi,
};
