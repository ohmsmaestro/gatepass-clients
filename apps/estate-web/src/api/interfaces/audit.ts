import type { Schema } from "@gatepass/api-client";

/** `GET /estate/audit-log`: 206 · Settings — Activity log. */
export type AuditLogPage = Schema<"EstateAuditLogResponse">;
export type AuditLogRow = Schema<"EstateAuditRow">;
export type AuditArea = Schema<"EstateAuditArea">;

/** Query of the log; empty text and `null` mean "not filtered". */
export interface AuditLogQuery {
  search: string;
  /** A team member's `userId`. */
  actorId: string;
  area: AuditArea | "";
  /** First day of the period, `YYYY-MM-DD` in Lagos. */
  from: string;
  /** Last day of the period, `YYYY-MM-DD` in Lagos; empty = up to today. */
  to: string;
  page: number;
}
