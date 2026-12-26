import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/units`: 181 · Houses & units. The estate never receives a
 * rent amount: rent is `rentStatus` only.
 */
export type UnitListResponse = Schema<"EstateUnitListResponse">;
export type UnitRow = Schema<"EstateUnitRow">;
/**
 * The figures above the list. `rentOverdue` is a count and
 * `longestOverdueDays` days (left out when no rent is overdue): never an
 * amount.
 */
export type UnitListStats = UnitListResponse["stats"];
export type UnitListTab = "ALL" | "OCCUPIED" | "VACANT" | "OWES_SERVICE_CHARGE";

/** Query of the list; empty text means "not filtered". */
export interface UnitListQuery {
  tab: UnitListTab;
  streetId: string;
  search: string;
  /** Only units with no landlord: the invite-landlord picker. */
  noLandlord: boolean;
  page: number;
}

export type Unit = Schema<"EstateUnit">;
export type UnitKind = Schema<"EstateUnitKind">;
export type Occupancy = Schema<"EstateOccupancy">;
export type InviteState = Schema<"EstateInviteState">;
export type RentStatus = Schema<"EstateRentStatus">;
export type ServiceChargeState = Schema<"EstateServiceChargeState">;
export type LandlordIdentity = Schema<"EstateLandlordIdentity">;

/** `GET /estate/units/{id}`: 182 · House 12 — unit detail. */
export type UnitDetail = Schema<"EstateUnitDetail">;
export type UnitEstateBill = Schema<"EstateUnitEstateBill">;
export type HouseholdMember = Schema<"EstateHouseholdMember">;
export type HouseholdStaff = Schema<"EstateHouseholdStaff">;

/** `POST /estate/units`: 183 · Houses & units — add unit. */
export type UnitCreateRequest = Schema<"EstateUnitCreateRequest">;

/** `PATCH /estate/units/{id}`: "Edit unit". */
export type UnitUpdateRequest = Schema<"EstateUnitUpdateRequest">;

export interface UnitUpdate extends UnitUpdateRequest {
  /** Path parameter; not part of the request body. */
  unitId: string;
  /** Sent as `If-Match`; not part of the request body. */
  version: number;
}

/** `GET /estate/gate-activity?unitId=`: "Visits this month" on 182. */
export type GateActivityResponse = Schema<"EstateGateActivityResponse">;
export type GateActivityRow = Schema<"EstateGateActivityRow">;
export type VisitCategory = Schema<"EstateVisitCategory">;

export interface UnitVisitsQuery {
  unitId: string;
  /** First and last day of the period, `YYYY-MM-DD` in Lagos. */
  from: string;
  to: string;
}
