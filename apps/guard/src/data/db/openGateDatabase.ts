import type { DB, Scalar } from "@op-engineering/op-sqlite";
import type {
  DatabaseChangeListener,
  DatabaseMigration,
  DatabaseTransaction,
  GateDatabase,
  OpenGateDatabase,
  PreparedQuery,
  SqlRow,
  SqlValue,
} from "./database";
import { GateMigrationError } from "./migrationError";

const DATABASE_FILE_NAME = "gate.db";

/** Parameters reach op-sqlite as a fresh array: it does not take a readonly one. */
function toScalars(parameters: readonly SqlValue[] | undefined): Scalar[] {
  return parameters ? [...parameters] : [];
}

async function applyMigrations(
  connection: DB,
  migrations: readonly DatabaseMigration[],
): Promise<void> {
  const versionResult = await connection.execute("PRAGMA user_version");
  const currentVersion = Number(versionResult.rows[0]?.user_version ?? 0);
  const pendingMigrations = migrations
    .filter((migration) => migration.version > currentVersion)
    .sort(
      (firstMigration, secondMigration) =>
        firstMigration.version - secondMigration.version,
    );
  if (pendingMigrations.length === 0) {
    return;
  }
  // All pending migrations commit together, or none does: a half-migrated
  // database is never opened.
  try {
    await runMigrations(connection, pendingMigrations, currentVersion);
  } catch (thrownValue) {
    throw new GateMigrationError(currentVersion, thrownValue);
  }
}

async function runMigrations(
  connection: DB,
  pendingMigrations: readonly DatabaseMigration[],
  currentVersion: number,
): Promise<void> {
  await connection.transaction(async (nativeTransaction) => {
    const transaction: DatabaseTransaction = {
      async execute(statement, parameters) {
        await nativeTransaction.execute(statement, toScalars(parameters));
      },
      async query<Row extends SqlRow>(
        statement: string,
        parameters?: readonly SqlValue[],
      ) {
        const queryResult = await nativeTransaction.execute(
          statement,
          toScalars(parameters),
        );
        return queryResult.rows as Row[];
      },
    };
    let reachedVersion = currentVersion;
    for (const migration of pendingMigrations) {
      await migration.up(transaction);
      reachedVersion = migration.version;
    }
    await nativeTransaction.execute(`PRAGMA user_version = ${reachedVersion}`);
  });
}

/**
 * Opens the one connection of the app (guard ARCHITECTURE section 7):
 * `op-sqlite` built with SQLCipher, WAL, migrated before anything reads it.
 *
 * The library is loaded here, on first use, so a bundle without the native
 * module still starts and only this call rejects.
 */
export const openGateDatabase: OpenGateDatabase = async ({
  encryptionKey,
  migrations,
}) => {
  const { open } = await import("@op-engineering/op-sqlite");
  // The 256-bit key is handed over as hexadecimal text; SQLCipher derives
  // its page key from it.
  const encryptionKeyText = Array.from(encryptionKey, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const connection = open({
    name: DATABASE_FILE_NAME,
    encryptionKey: encryptionKeyText,
  });
  await connection.execute("PRAGMA journal_mode = WAL");
  await connection.execute("PRAGMA synchronous = NORMAL");
  await connection.execute("PRAGMA foreign_keys = ON");
  await connection.execute("PRAGMA cipher_memory_security = ON");
  await applyMigrations(connection, migrations);

  const changeListeners = new Set<DatabaseChangeListener>();
  const changedTables = new Set<string>();
  connection.updateHook(({ table }) => {
    changedTables.add(table);
  });

  function announceChanges() {
    if (changedTables.size === 0) {
      return;
    }
    const committedTables = [...changedTables];
    changedTables.clear();
    for (const changeListener of changeListeners) {
      changeListener(committedTables);
    }
  }

  const gateDatabase: GateDatabase = {
    prepareQuery<Row extends SqlRow>(statement: string): PreparedQuery<Row> {
      const preparedStatement = connection.prepareStatement(statement);
      function run(parameters: readonly SqlValue[] | undefined): Row[] {
        preparedStatement.bindSync(toScalars(parameters));
        return preparedStatement.executeSync().rows as Row[];
      }
      return {
        all: (parameters) => run(parameters),
        first: (parameters) => run(parameters)[0] ?? null,
      };
    },

    async transaction<Result>(
      work: (transaction: DatabaseTransaction) => Promise<Result>,
    ): Promise<Result> {
      let workResult: Result | undefined;
      try {
        await connection.transaction(async (nativeTransaction) => {
          workResult = await work({
            async execute(statement, parameters) {
              await nativeTransaction.execute(statement, toScalars(parameters));
            },
            async query<Row extends SqlRow>(
              statement: string,
              parameters?: readonly SqlValue[],
            ) {
              const queryResult = await nativeTransaction.execute(
                statement,
                toScalars(parameters),
              );
              return queryResult.rows as Row[];
            },
          });
        });
      } catch (thrownValue) {
        // Rolled back: nothing changed, so nothing is announced.
        changedTables.clear();
        throw thrownValue;
      }
      announceChanges();
      return workResult as Result;
    },

    onChange(listener) {
      changeListeners.add(listener);
      return () => {
        changeListeners.delete(listener);
      };
    },

    async close() {
      changeListeners.clear();
      connection.close();
    },

    async destroy() {
      changeListeners.clear();
      connection.delete();
    },
  };
  return gateDatabase;
};
