import type { DatabaseMigration } from "../database";
import { guardSignInMigration } from "./001_guard_sign_in";
import { gateCacheMigration } from "./002_gate_cache";
import { gateDeskMigration } from "./003_gate_desk";

/** Every migration, in version order. Forward only. */
export const gateDatabaseMigrations: readonly DatabaseMigration[] = [
  guardSignInMigration,
  gateCacheMigration,
  gateDeskMigration,
];
