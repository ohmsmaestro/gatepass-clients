import type { Schema } from "@gatepass/api-client";

/**
 * Levies & payments (192–195). The estate bills service charge and levies
 * only: nothing here holds a rent amount or a landlord's payout detail,
 * and settlements are the estate account's own.
 */

/** `GET /estate/levies/summary`: the cards and "Latest payments" of 192. */
export type LevySummary = Schema<"EstateLevySummary">;
export type PaymentRow = Schema<"EstatePaymentRow">;
export type PayChannel = Schema<"EstatePayChannel">;

/** `GET /estate/levies?status=`: the "Bills" card of 192. */
export type LevyListResponse = Schema<"EstateLevyListResponse">;
export type LevyRow = Schema<"EstateLevyRow">;
export type LevyStatus = Schema<"EstateLevyStatus">;
export type LevyListTab = "ACTIVE" | "COMPLETE";

export interface LevyListQuery {
  status: LevyListTab;
  page: number;
}

/** `POST /estate/levies/preview` and `POST /estate/levies`: 194 · bill a levy. */
export type LevyScope = Schema<"EstateLevyScope">;
export type LevyScopeFilter = Schema<"EstateLevyScopeFilter">;
export type LevyPreviewRequest = Schema<"EstateLevyPreviewRequest">;
export type LevyPreviewResponse = Schema<"EstateLevyPreviewResponse">;
export type LevyCreateRequest = Schema<"EstateLevyCreateRequest">;
export type LevyCreateResponse = Schema<"EstateLevyCreateResponse">;

export interface LevyCreate extends LevyCreateRequest {
  /** Sent as `Idempotency-Key`; not part of the request body. */
  idempotencyKey: string;
}

/** `GET /estate/levies/{id}`: 193 · Q1 2027 — levy detail. */
export type Levy = Schema<"EstateLevy">;
export type LevyDetail = Schema<"EstateLevyDetail">;

/** `GET /estate/levies/{id}/lines`: one line per billed unit. */
export type LevyLine = Schema<"EstateLevyLine">;
export type LevyLineListResponse = Schema<"EstateLevyLineListResponse">;
export type LevyLineTab = "ALL" | "OWES" | "PAID";

export interface LevyLineQuery {
  levyId: string;
  tab: LevyLineTab;
  streetId: string;
  search: string;
  page: number;
}

/** `PATCH /estate/levies/{id}`: "Change due date" (not designed). */
export interface LevyDueDateUpdate extends Schema<"EstateLevyUpdateRequest"> {
  /** Path parameter; not part of the request body. */
  levyId: string;
  /** Sent as `If-Match`. */
  version: number;
}

/** `GET /estate/settlements?month=`: settlements to the estate account. */
export type Settlement = Schema<"EstateSettlement">;
export type SettlementStatus = Schema<"EstateSettlementStatus">;
export type SettlementListResponse = Schema<"EstateSettlementListResponse">;
