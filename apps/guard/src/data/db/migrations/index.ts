import type { DatabaseMigration } from "../database";
import { guardSignInMigration } from "./001_guard_sign_in";
import { gateCacheMigration } from "./002_gate_cache";

/** Every migration, in version order. Forward only. */
export const gateDatabaseMigrations: readonly DatabaseMigration[] = [
  guardSignInMigration,
  gateCacheMigration,
];
