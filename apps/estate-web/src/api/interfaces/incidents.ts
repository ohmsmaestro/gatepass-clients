import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/incidents`: 168 · Incidents. Reports and emergency alerts
 * raised by guards on the gate phones, and incidents logged here.
 */
export type IncidentListResponse = Schema<"EstateIncidentListResponse">;
export type IncidentRow = Schema<"EstateIncidentRow">;
export type IncidentCategory = Schema<"EstateIncidentCategory">;
export type IncidentType = Schema<"EstateIncidentType">;
export type IncidentStatus = Schema<"EstateIncidentStatus">;
export type IncidentOutcome = Schema<"EstateIncidentOutcome">;
export type IncidentTabCounts = IncidentListResponse["tabCounts"];
export type IncidentActiveEmergency = NonNullable<
  IncidentListResponse["activeEmergency"]
>;
export type IncidentListTab = "OPEN" | "CLOSED" | "EMERGENCY";
/** "All types" is the empty text. */
export type IncidentCategoryFilter = IncidentCategory | "";
/** The date chip: "This month" unless another range is chosen. */
export type IncidentDateRange =
  "THIS_MONTH" | "LAST_30_DAYS" | "LAST_3_MONTHS" | "THIS_YEAR";

/** Query of the list; empty text means "not filtered". */
export interface IncidentListQuery {
  tab: IncidentListTab;
  category: IncidentCategoryFilter;
  range: IncidentDateRange;
  search: string;
  page: number;
}

/** `GET /estate/incidents/{id}`: 169 · Gate 1 — incident detail. */
export type Incident = Schema<"EstateIncident">;
export type IncidentDetail = Schema<"EstateIncidentDetail">;
export type IncidentTimelineEvent = Schema<"EstateIncidentTimelineEvent">;
export type IncidentLinkedVisit = Schema<"EstateIncidentLinkedVisit">;
export type IncidentLinkedIncident = Schema<"EstateIncidentLinkedIncident">;

/** `POST /estate/incidents`: "Log an incident" (not designed). */
export type IncidentCreateRequest = Schema<"EstateIncidentCreateRequest">;

export interface IncidentCreate extends IncidentCreateRequest {
  /** Sent as `Idempotency-Key`; not part of the request body. */
  idempotencyKey: string;
}

/** `PATCH /estate/incidents/{id}`: a new owner. */
export interface IncidentOwnerUpdate extends Schema<"EstateIncidentUpdateRequest"> {
  /** Path parameter; not part of the request body. */
  incidentId: string;
  /** Sent as `If-Match`; not part of the request body. */
  version: number;
}

/** `POST /estate/incidents/{id}/notes`. */
export interface IncidentNoteCreate extends Schema<"EstateIncidentNoteRequest"> {
  /** Path parameter; not part of the request body. */
  incidentId: string;
}

/** `POST /estate/incidents/{id}/close`: 170 · Gate 1 — close incident. */
export type IncidentCloseRequest = Schema<"EstateIncidentCloseRequest">;
export type IncidentCloseResponse = Schema<"EstateIncidentCloseResponse">;

export interface IncidentClose extends IncidentCloseRequest {
  /** Path parameter; not part of the request body. */
  incidentId: string;
}
