import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/landlords`: 185 · Landlords. No estate response carries a
 * rent amount or a landlord's payout details.
 */
export type LandlordListResponse = Schema<"EstateLandlordListResponse">;
export type LandlordRow = Schema<"EstateLandlordRow">;
export type LandlordListStats = LandlordListResponse["stats"];
export type LandlordStatus = Schema<"EstateLandlordStatus">;
export type LandlordInviteReference = Schema<"EstateLandlordInviteRef">;
export type LandlordListTab = "ALL" | "ACTIVE" | "INVITES";
/**
 * The orders of the list (185 · Landlords): newest invite first, by name,
 * or the landlord with the most units first.
 */
export type LandlordSort = "-invitedAt" | "name" | "-units";

/** Query of the list; empty text means "not filtered". */
export interface LandlordListQuery {
  tab: LandlordListTab;
  search: string;
  sort: LandlordSort;
  page: number;
}

/** `GET /estate/landlords/{id}`: 186 · Emeka Okafor — landlord detail. */
export type LandlordDetail = Schema<"EstateLandlordDetail">;
export type LandlordUnit = LandlordDetail["units"][number];

/** `POST /estate/landlord-invites` and its resend / cancel: 187, 188. */
export type LandlordInvite = Schema<"EstateLandlordInvite">;
export type LandlordInviteCreateRequest =
  Schema<"EstateLandlordInviteCreateRequest">;
export type LandlordInviteCreateResponse =
  Schema<"EstateLandlordInviteCreateResponse">;

/**
 * `POST /estate/landlords/{id}/units`: more units for a landlord who has
 * already joined (not designed; from 183 and 186).
 */
export type LandlordAssignUnitsRequest =
  Schema<"EstateLandlordAssignUnitsRequest">;

export interface LandlordAssignUnits extends LandlordAssignUnitsRequest {
  landlordId: string;
}

export interface LandlordInviteCreate extends LandlordInviteCreateRequest {
  /** Sent as `Idempotency-Key`; not part of the request body. */
  idempotencyKey: string;
}
