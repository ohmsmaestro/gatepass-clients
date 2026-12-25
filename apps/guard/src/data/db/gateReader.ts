import type { SqlRow, SqlValue } from "./database";

/**
 * Synchronous indexed reads, the only thing the read side of the
 * repositories needs. The app gives the open gate database
 * (`appGateReader`); anything that can run SQLite can stand in for it.
 */
export interface GateReader {
  first<Row extends SqlRow>(
    statement: string,
    parameters?: readonly SqlValue[],
  ): Row | null;
  all<Row extends SqlRow>(
    statement: string,
    parameters?: readonly SqlValue[],
  ): Row[];
}
