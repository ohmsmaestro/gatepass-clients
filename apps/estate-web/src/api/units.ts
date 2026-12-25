import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import {
  type PreviewResult,
  previewCreateUnits,
  previewUnitDetail,
  previewUnitList,
  previewUnitVisits,
  previewUpdateUnit,
} from "./people-preview";
import type {
  GateActivityResponse,
  Unit,
  UnitCreateRequest,
  UnitDetail,
  UnitListQuery,
  UnitListResponse,
  UnitUpdate,
  UnitVisitsQuery,
} from "@/api/interfaces/units";

/** Rows a page of the units list holds; the platform's default. */
export const UNITS_PAGE_SIZE = 25;
/** Rows the invite-landlord unit picker asks for. */
const UNIT_PICKER_SIZE = 20;
/** Rows of "Visits this month" on the unit page. */
const UNIT_VISITS_SIZE = 5;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/**
 * Units with their landlord, tenant and status. People & units roles
 * (`x-roles`); Front desk does not receive `serviceCharge`. Rent is a
 * status only: no amount is ever returned.
 */
function getUnitsApi(unitListQuery: UnitListQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewUnitList(unitListQuery));
  }
  return handleRequest<UnitListResponse>(() =>
    clientRequest().get("estate/units", {
      params: {
        tab: unitListQuery.tab === "ALL" ? undefined : unitListQuery.tab,
        streetId: unitListQuery.streetId || undefined,
        q: unitListQuery.search.trim() || undefined,
        noLandlord: unitListQuery.noLandlord || undefined,
        page: unitListQuery.page,
        size: unitListQuery.noLandlord ? UNIT_PICKER_SIZE : UNITS_PAGE_SIZE,
      },
    }),
  );
}

/**
 * The units with no landlord, for the invite-landlord unit picker.
 * `isPickerOpen` is not sent: the picker asks only while it is open.
 */
function getUnitsWithoutLandlordApi({
  search,
}: {
  search: string;
  isPickerOpen: boolean;
}) {
  return getUnitsApi({
    tab: "ALL",
    streetId: "",
    search,
    noLandlord: true,
    page: 1,
  });
}

function getUnitApi({ unitId }: { unitId: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewUnitDetail(unitId));
  }
  return handleRequest<UnitDetail>(() =>
    clientRequest().get(`estate/units/${encodeURIComponent(unitId)}`),
  );
}

/** One house, or one flat per number of a block. */
function createUnitsApi(unitRequest: UnitCreateRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateUnits(unitRequest));
  }
  return handleRequest<Unit[]>(() =>
    clientRequest().post("estate/units", unitRequest),
  );
}

/** `If-Match` carries the `version` the drawer was opened with. */
function updateUnitApi({ unitId, version, ...unitRequest }: UnitUpdate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewUpdateUnit({ unitId, version, ...unitRequest }),
    );
  }
  return handleRequest<UnitDetail>(() =>
    clientRequest({ headers: { "If-Match": String(version) } }).patch(
      `estate/units/${encodeURIComponent(unitId)}`,
      unitRequest,
    ),
  );
}

/** The newest gate-log rows of one unit in a period. Gates & incidents roles. */
function getUnitVisitsApi(unitVisitsQuery: UnitVisitsQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewUnitVisits(unitVisitsQuery.unitId));
  }
  return handleRequest<GateActivityResponse>(() =>
    clientRequest().get("estate/gate-activity", {
      params: {
        unitId: unitVisitsQuery.unitId,
        from: unitVisitsQuery.from,
        to: unitVisitsQuery.to,
        page: 1,
        size: UNIT_VISITS_SIZE,
      },
    }),
  );
}

export {
  getUnitsApi,
  getUnitsWithoutLandlordApi,
  getUnitApi,
  createUnitsApi,
  updateUnitApi,
  getUnitVisitsApi,
};
