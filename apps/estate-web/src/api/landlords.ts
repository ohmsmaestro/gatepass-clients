import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import {
  type PreviewResult,
  previewAssignLandlordUnits,
  previewCancelLandlordInvite,
  previewCreateLandlordInvite,
  previewLandlordDetail,
  previewLandlordList,
  previewResendLandlordInvite,
} from "./people-preview";
import type {
  LandlordAssignUnits,
  LandlordDetail,
  LandlordInvite,
  LandlordInviteCreate,
  LandlordInviteCreateResponse,
  LandlordListQuery,
  LandlordListResponse,
} from "@/api/interfaces/landlords";

/** Rows a page of the landlords list holds; the platform's default. */
export const LANDLORDS_PAGE_SIZE = 25;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/**
 * Landlords with their units, identity check and invite. People & units
 * roles (`x-roles`). No rent amount and no payout detail is ever returned.
 */
function getLandlordsApi(landlordListQuery: LandlordListQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewLandlordList(landlordListQuery));
  }
  return handleRequest<LandlordListResponse>(() =>
    clientRequest().get("estate/landlords", {
      params: {
        tab:
          landlordListQuery.tab === "ALL" ? undefined : landlordListQuery.tab,
        q: landlordListQuery.search.trim() || undefined,
        sort: landlordListQuery.sort,
        page: landlordListQuery.page,
        size: LANDLORDS_PAGE_SIZE,
      },
    }),
  );
}

/**
 * The landlords who have joined, by name, for the "Landlord" field of the
 * add-unit drawer (the first page). `isPickerOpen` is not sent: the field
 * asks only while the drawer is open.
 */
function getJoinedLandlordsApi(pickerState: { isPickerOpen: boolean }) {
  void pickerState;
  return getLandlordsApi({ tab: "ACTIVE", search: "", sort: "name", page: 1 });
}

function getLandlordApi({ landlordId }: { landlordId: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewLandlordDetail(landlordId));
  }
  return handleRequest<LandlordDetail>(() =>
    clientRequest().get(`estate/landlords/${encodeURIComponent(landlordId)}`),
  );
}

/**
 * Gives a landlord who has already joined more units that have no landlord.
 * Answers the landlord's detail. `UNIT_HAS_LANDLORD` names the units that
 * are taken; `INVALID_STATE_TRANSITION` when the landlord has not joined.
 */
function assignLandlordUnitsApi({ landlordId, unitIds }: LandlordAssignUnits) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewAssignLandlordUnits(landlordId, unitIds));
  }
  return handleRequest<LandlordDetail>(() =>
    clientRequest().post(
      `estate/landlords/${encodeURIComponent(landlordId)}/units`,
      { unitIds },
    ),
  );
}

/** Sends the WhatsApp and SMS link; safe to repeat with the same key. */
function createLandlordInviteApi({
  idempotencyKey,
  ...inviteRequest
}: LandlordInviteCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateLandlordInvite(inviteRequest));
  }
  return handleRequest<LandlordInviteCreateResponse>(() =>
    clientRequest({}, { idempotencyKey }).post(
      "estate/landlord-invites",
      inviteRequest,
    ),
  );
}

/** Answers a new invite with a new code and expiry; the old link stops working. */
function resendLandlordInviteApi(inviteId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewResendLandlordInvite(inviteId));
  }
  return handleRequest<LandlordInvite>(() =>
    clientRequest().post(
      `estate/landlord-invites/${encodeURIComponent(inviteId)}/resend`,
    ),
  );
}

/** Frees the invited units for another landlord. */
function cancelLandlordInviteApi(inviteId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCancelLandlordInvite(inviteId));
  }
  return handleRequest<LandlordInvite>(() =>
    clientRequest().post(
      `estate/landlord-invites/${encodeURIComponent(inviteId)}/cancel`,
    ),
  );
}

export {
  getLandlordsApi,
  getJoinedLandlordsApi,
  getLandlordApi,
  assignLandlordUnitsApi,
  createLandlordInviteApi,
  resendLandlordInviteApi,
  cancelLandlordInviteApi,
};
