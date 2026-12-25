import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/residents`: 189 · Residents. Residents are read-only for the
 * estate: landlords invite tenants, and tenants add their household and
 * staff. Rent is a status only; household phones arrive masked.
 */
export type ResidentListResponse = Schema<"EstateResidentListResponse">;
export type ResidentRow = Schema<"EstateResidentRow">;
export type ResidentStatus = Schema<"EstateResidentStatus">;
export type ResidentTabCounts = ResidentListResponse["tabCounts"];
export type ResidentListTab = "HOUSEHOLDS" | "STAFF" | "PAUSED" | "ENDED";

/** Query of the list; empty text means "not filtered". */
export interface ResidentListQuery {
  tab: ResidentListTab;
  streetId: string;
  search: string;
  page: number;
}

/** `GET /estate/residents/{tenancyId}`: 190 · Adaeze Obi — resident detail. */
export type ResidentDetail = Schema<"EstateResidentDetail">;
export type ResidentTenant = ResidentDetail["tenant"];
export type ResidentPassCounts = ResidentDetail["passesThisMonth"];

/**
 * `POST /estate/units/{id}/access-suspensions` and
 * `POST /estate/access-suspensions/{id}/lift`: 191 · suspend access, and
 * "Resume access" (not designed).
 */
export type AccessSuspension = Schema<"EstateAccessSuspension">;
export type SuspensionReason = Schema<"EstateSuspensionReason">;
export type AccessSuspensionCreateRequest =
  Schema<"EstateAccessSuspensionCreateRequest">;
export type AccessSuspensionCreateResponse =
  Schema<"EstateAccessSuspensionCreateResponse">;

export interface AccessSuspensionCreate extends AccessSuspensionCreateRequest {
  /** Path parameter: the household's unit; not part of the request body. */
  unitId: string;
}
