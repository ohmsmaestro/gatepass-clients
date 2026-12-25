import type { DatabaseMigration } from "../database";
import { guardSignInMigration } from "./001_guard_sign_in";

/** Every migration, in version order. Forward only. */
export const gateDatabaseMigrations: readonly DatabaseMigration[] = [
  guardSignInMigration,
];
