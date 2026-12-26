import type { Schema } from "@gatepass/api-client";

/** `POST /estate/setup-call-requests`: 159 · Let's set up Palm Estate. */
export type SetupCallRequestCreate = Schema<"EstateSetupCallRequestCreate">;
export type SetupCallRequest = Schema<"EstateSetupCallRequest">;

/** `POST /estate/training-requests`: "Book on-site training" on 207 · Help & support. */
export type TrainingRequestCreate = Schema<"EstateTrainingRequestCreate">;
export type TrainingRequest = Schema<"EstateTrainingRequest">;

/**
 * `GET` · `PUT /estate/profile`: 199 · Settings — Estate & gates.
 * `PUT` · `DELETE /estate/rules-document`: the estate's house rules, the
 * document a landlord shares with a tenancy ("Share estate rules"). The
 * profile leaves `rulesDocument` out while the estate has none.
 */
export type EstateRulesDocument = Schema<"EstateRulesDocument">;
export type EstateRulesDocumentRequest = Schema<"EstateRulesDocumentRequest">;

export type EstateProfile = Schema<"EstateProfile">;
export type EstateProfileUpdateRequest = Schema<"EstateProfileUpdateRequest">;

export interface EstateProfileUpdate extends EstateProfileUpdateRequest {
  /** Sent as `If-Match`; not part of the request body. */
  version: number;
}

/** `GET /estate/settlement-account` and its change flow. */
export type SettlementAccountResponse =
  Schema<"EstateSettlementAccountResponse">;
export type SettlementAccount = Schema<"EstateSettlementAccount">;
export type SettlementAccountRequest = Schema<"EstateSettlementAccountRequest">;
export type SettlementAccountResolveResponse =
  Schema<"EstateSettlementAccountResolveResponse">;
export type Bank = Schema<"EstateBank">;

/** `GET` · `POST /estate/gates`, `PATCH /estate/gates/{id}`. */
export type Gate = Schema<"EstateGate">;
export type GateTraffic = Schema<"EstateGateTraffic">;
export type GateCreateRequest = Schema<"EstateGateCreateRequest">;
export type GateUpdateRequest = Schema<"EstateGateUpdateRequest">;

export interface GateUpdate extends GateUpdateRequest {
  /** Path parameter; not part of the request body. */
  gateId: string;
  /** Sent as `If-Match`; not part of the request body. */
  version: number;
}

/** `GET` · `PUT /estate/visitor-rules`: 200 · Settings — Visitor rules. */
export type VisitorRules = Schema<"EstateVisitorRules">;
export type VisitorRulesUpdateRequest =
  Schema<"EstateVisitorRulesUpdateRequest">;

export interface VisitorRulesUpdate extends VisitorRulesUpdateRequest {
  /** Sent as `If-Match`; not part of the request body. */
  version: number;
}

/** Reference data: streets, blocks and service-charge bands. */
export type Street = Schema<"EstateStreet">;
export type Block = Schema<"EstateBlock">;
export type ServiceChargeBand = Schema<"EstateServiceChargeBand">;
export type ReferenceNameRequest = Schema<"EstateNameRequest">;
export type ServiceChargeBandCreateRequest =
  Schema<"EstateServiceChargeBandCreateRequest">;

export interface ReferenceNameUpdate extends ReferenceNameRequest {
  /** Path parameter; not part of the request body. */
  id: string;
  /** Sent as `If-Match`; not part of the request body. */
  version: number;
}
