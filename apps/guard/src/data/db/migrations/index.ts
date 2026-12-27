import type { DatabaseMigration } from "../database";
import { guardSignInMigration } from "./001_guard_sign_in";
import { gateCacheMigration } from "./002_gate_cache";
import { gateDeskMigration } from "./003_gate_desk";
import { passCodeUniqueMigration } from "./004_pass_code_unique";
import { telemetryMigration } from "./005_telemetry";
import { analyticsEventIdMigration } from "./006_analytics_event_id";
import { visitWalkInPurposeMigration } from "./007_visit_walk_in_purpose";

/** Every migration, in version order. Forward only. */
export const gateDatabaseMigrations: readonly DatabaseMigration[] = [
  guardSignInMigration,
  gateCacheMigration,
  gateDeskMigration,
  passCodeUniqueMigration,
  telemetryMigration,
  analyticsEventIdMigration,
  visitWalkInPurposeMigration,
];
