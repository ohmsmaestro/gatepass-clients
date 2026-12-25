/**
 * Local database contract (guard ARCHITECTURE section 7). Interfaces only.
 *
 * The implementation (`openGateDatabase.ts`) is one `op-sqlite` connection
 * built with SQLCipher, opened with the unwrapped database key,
 * `journal_mode = WAL`.
 */

export type SqlValue = string | number | null | Uint8Array;

export type SqlRow = Record<string, SqlValue>;

/**
 * Handle passed to repositories inside a unit of work. Every use-case is
 * exactly one transaction; no screen writes two tables itself.
 */
export interface DatabaseTransaction {
  execute(statement: string, parameters?: readonly SqlValue[]): Promise<void>;
  query<Row extends SqlRow>(
    statement: string,
    parameters?: readonly SqlValue[],
  ): Promise<Row[]>;
}

/** A statement prepared at bootstrap for the synchronous verdict path. */
export interface PreparedQuery<Row extends SqlRow> {
  all(parameters?: readonly SqlValue[]): Row[];
  first(parameters?: readonly SqlValue[]): Row | null;
}

export type DatabaseChangeListener = (changedTables: readonly string[]) => void;

export interface GateDatabase {
  /** Synchronous read through JSI, for the 0.2 s verdict. */
  prepareQuery<Row extends SqlRow>(statement: string): PreparedQuery<Row>;
  /** Runs `work` in one transaction; change notifications fire after commit. */
  transaction<Result>(
    work: (transaction: DatabaseTransaction) => Promise<Result>,
  ): Promise<Result>;
  /** Subscribes to committed changes; returns the unsubscribe function. */
  onChange(listener: DatabaseChangeListener): () => void;
  close(): Promise<void>;
  /** Closes the connection and deletes the file: wipe and re-enrolment. */
  destroy(): Promise<void>;
}

/** `data/db/migrations/NNN_name.ts`: applied in order inside one transaction. */
export interface DatabaseMigration {
  /** Recorded in `PRAGMA user_version`. */
  version: number;
  name: string;
  /**
   * Synced tables may be dropped and rebuilt (followed by a forced full
   * resync); device-origin tables are only ever altered additively.
   */
  up(transaction: DatabaseTransaction): Promise<void>;
  requiresFullResync?: boolean;
}

export interface OpenGateDatabaseOptions {
  /** Database key, unwrapped from the Android Keystore. */
  encryptionKey: Uint8Array;
  migrations: readonly DatabaseMigration[];
}

export type OpenGateDatabase = (
  options: OpenGateDatabaseOptions,
) => Promise<GateDatabase>;
