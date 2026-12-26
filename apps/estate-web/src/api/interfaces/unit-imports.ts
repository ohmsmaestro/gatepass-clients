import type { Schema } from "@gatepass/api-client";

/**
 * `POST /estate/unit-imports`, `GET /estate/unit-imports/{id}`:
 * 184 · Houses & units — import units. The job after the platform has
 * checked the spreadsheet; nothing is added until it is committed.
 */
export type UnitImportJob = Schema<"EstateUnitImportJob">;

/**
 * A row the check refused: its row number, the unit it names (drawn as
 * "—" when the label could not be read) and what is wrong with it.
 */
export type UnitImportProblem = UnitImportJob["problems"][number];

export type UnitImportStatus = UnitImportJob["status"];
export type UnitImportCreateRequest = Schema<"EstateUnitImportCreateRequest">;
export type UnitImportCommitResponse = Schema<"EstateUnitImportCommitResponse">;

/** Path parameter and header of `POST /estate/unit-imports/{id}/commit`. */
export interface UnitImportCommit {
  jobId: string;
  idempotencyKey: string;
}

/** The template spreadsheet as a file the browser can save. */
export interface UnitImportTemplate {
  file: Blob;
  fileName: string;
}
