import type { Schema } from "@gatepass/api-client";

/**
 * `POST /estate/unit-imports`, `GET /estate/unit-imports/{id}`:
 * 184 · Houses & units — import units. The job after the platform has
 * checked the spreadsheet; nothing is added until it is committed.
 */
type UnitImportJobContract = Schema<"EstateUnitImportJob">;

/**
 * A row the check refused. The artboard's "Unit" column needs the row's
 * unit label, which the contract does not carry yet: `unitLabel` is read
 * when the platform sends it and drawn as "—" when it does not.
 */
export type UnitImportProblem = UnitImportJobContract["problems"][number] & {
  unitLabel?: string | null;
};

/**
 * The job as the console reads it. `fileName` and `sizeBytes` are not in
 * the contract either: the modal keeps the chosen file's own name and
 * size, and reads these only to restore the file row after a reload.
 */
export type UnitImportJob = Omit<UnitImportJobContract, "problems"> & {
  problems: UnitImportProblem[];
  fileName?: string | null;
  sizeBytes?: number | null;
};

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
