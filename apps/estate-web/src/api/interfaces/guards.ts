import type { Schema } from "@gatepass/api-client";

/** `GET /estate/guards`: the table of 172 · Guards & gates. */
export type GuardListResponse = Schema<"EstateGuardListResponse">;
export type GuardRole = Schema<"EstateGuardRole">;
export type GuardStatus = Schema<"EstateGuardStatus">;

/**
 * A row of the guards table. `addedOn` is drawn on the artboard ("Added
 * 22 Dec" under a guard whose PIN is not set) but is not in the contract
 * yet, so the row falls back to the masked phone without it.
 */
export type GuardRow = Schema<"EstateGuardRow"> & { addedOn?: string | null };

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

type ContractGuardDetail = Schema<"EstateGuardDetail">;

/**
 * `GET /estate/guards/{id}`: 173 · guard detail. The optional fields are
 * drawn on the artboard but are not in the contract yet; each has a
 * fallback on the page, so the page reads the same response either way.
 */
export type GuardDetail = ContractGuardDetail & {
  stats: ContractGuardDetail["stats"] & {
    /** "Entries this week 214". */
    entriesThisWeek?: number;
    /** "of 60 on the roster". */
    rosteredHoursThisWeek?: number;
    /** "Missed sign-ins 0 · last 30 days". */
    missedSignIns30d?: number;
  };
  /** Signed in on a gate phone now: "● On shift". */
  onShift?: boolean;
  /** "PIN · Set · changed 3 Nov". */
  pinChangedOn?: string | null;
};

export type GuardPinResetResponse = Schema<"EstateGuardPinResetResponse">;
export type GuardSetupCodeResponse = Schema<"EstateGuardSetupCodeResponse">;

/** `POST /estate/gates/{id}/enrolment-codes`: 176 · Enrol a gate phone. */
export type EnrolmentCode = Schema<"EstateEnrolmentCode">;
export type EnrolmentCodeStatus = Schema<"EstateEnrolmentCodeStatus">;
