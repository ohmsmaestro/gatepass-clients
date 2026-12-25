import type { Schema } from "@gatepass/api-client";

/** `POST /estate/exports` and `GET /estate/exports/{id}` (SYSTEM_DESIGN 5.15). */
export type ExportJob = Schema<"EstateExportJob">;
export type ExportKind = Schema<"EstateExportKind">;
export type ExportCreateRequest = Schema<"EstateExportCreateRequest">;

export interface ExportCreate extends ExportCreateRequest {
  /** Sent as `Idempotency-Key`; not part of the request body. */
  idempotencyKey: string;
}
