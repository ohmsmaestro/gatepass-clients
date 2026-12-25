import type { Schema } from "@gatepass/api-client";

/** `GET /estate/guards`: the table of 172 · Guards & gates. */
export type GuardListResponse = Schema<"EstateGuardListResponse">;
export type GuardRole = Schema<"EstateGuardRole">;
export type GuardStatus = Schema<"EstateGuardStatus">;

/** A row of the guards table; `addedOn` is drawn as "Added 22 Dec" while the PIN is not set. */
export type GuardRow = Schema<"EstateGuardRow">;

export type GuardListTab = "ALL" | "ON_SHIFT" | "OFF" | "SETUP_PENDING";

export interface GuardListQuery {
  tab: GuardListTab;
  gateId: string;
  search: string;
  page: number;
}

/** A guard's own record: the profile card and the edit drawer. */
export type Guard = Schema<"EstateGuard">;
export type GuardCreateRequest = Schema<"EstateGuardCreateRequest">;
export type GuardCreateResponse = Schema<"EstateGuardCreateResponse">;
export type GuardUpdateRequest = Schema<"EstateGuardUpdateRequest">;
export type GuardShiftRow = Schema<"EstateGuardShiftRow">;
export type GuardIncidentRow = Schema<"EstateIncidentRow">;

export type GuardDetailTab = "OVERVIEW" | "GATE_LOG" | "SHIFTS" | "INCIDENTS";

/**
 * `GET /estate/guards/{id}`: 173 · guard detail, with the week's figures,
 * whether the guard is signed in on a gate phone now (`onShift`) and the
 * state of the PIN (`pin`, never the PIN itself).
 */
export type GuardDetail = Schema<"EstateGuardDetail">;

export type GuardPinResetResponse = Schema<"EstateGuardPinResetResponse">;
export type GuardSetupCodeResponse = Schema<"EstateGuardSetupCodeResponse">;

/** `POST /estate/gates/{id}/enrolment-codes`: 176 · Enrol a gate phone. */
export type EnrolmentCode = Schema<"EstateEnrolmentCode">;
export type EnrolmentCodeStatus = Schema<"EstateEnrolmentCodeStatus">;
