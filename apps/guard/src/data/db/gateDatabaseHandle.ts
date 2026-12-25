import type { GateDatabase } from "./database";
import { gateDatabaseMigrations } from "./migrations";
import { openGateDatabase } from "./openGateDatabase";

/**
 * The one open connection. It exists only while the phone is enrolled: the
 * database key is created at enrolment and the file is deleted by a wipe.
 */
let openDatabase: GateDatabase | null = null;
const handleListeners = new Set<() => void>();

function hexToBytes(hexText: string): Uint8Array {
  const bytes = new Uint8Array(hexText.length / 2);
  for (let position = 0; position < bytes.length; position += 1) {
    bytes[position] = Number.parseInt(
      hexText.slice(position * 2, position * 2 + 2),
      16,
    );
  }
  return bytes;
}

function announceHandleChange() {
  for (const handleListener of handleListeners) {
    handleListener();
  }
}

/** Opens and migrates the database with the unwrapped key (hexadecimal). */
export async function openGateDatabaseWithKey(
  databaseKey: string,
): Promise<GateDatabase> {
  if (openDatabase !== null) {
    return openDatabase;
  }
  openDatabase = await openGateDatabase({
    encryptionKey: hexToBytes(databaseKey),
    migrations: gateDatabaseMigrations,
  });
  announceHandleChange();
  return openDatabase;
}

/** `null` while the phone is not enrolled. */
export function getGateDatabase(): GateDatabase | null {
  return openDatabase;
}

/** Wipe and re-enrolment: closes the connection and deletes the file. */
export async function destroyGateDatabase(): Promise<void> {
  const databaseToDestroy = openDatabase;
  openDatabase = null;
  announceHandleChange();
  await databaseToDestroy?.destroy();
}

/** Tells live queries that a database was opened or destroyed. */
export function onGateDatabaseHandleChange(listener: () => void): () => void {
  handleListeners.add(listener);
  return () => {
    handleListeners.delete(listener);
  };
}
