import type { PreparedQuery, SqlRow } from "./database";
import {
  getGateDatabase,
  onGateDatabaseHandleChange,
} from "./gateDatabaseHandle";
import type { GateReader } from "./gateReader";

/** Prepared statements are kept per SQL text for the life of the connection. */
let preparedQueries = new Map<string, PreparedQuery<SqlRow>>();

onGateDatabaseHandleChange(() => {
  preparedQueries = new Map();
});

function prepare<Row extends SqlRow>(
  statement: string,
): PreparedQuery<Row> | null {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return null;
  }
  let preparedQuery = preparedQueries.get(statement);
  if (preparedQuery === undefined) {
    preparedQuery = gateDatabase.prepareQuery<SqlRow>(statement);
    preparedQueries.set(statement, preparedQuery);
  }
  return preparedQuery as PreparedQuery<Row>;
}

/** Reads from the open gate database; empty answers while none is open. */
export const appGateReader: GateReader = {
  first(statement, parameters) {
    return prepare<never>(statement)?.first(parameters) ?? null;
  },
  all(statement, parameters) {
    return prepare<never>(statement)?.all(parameters) ?? [];
  },
};
