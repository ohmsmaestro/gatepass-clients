/**
 * A pending migration threw. All pending migrations run in one transaction,
 * so the database is still exactly as the previous bundle left it: that is
 * what makes rolling the bundle back safe (GRD-187).
 */
export class GateMigrationError extends Error {
  /** The schema version the database is still at. */
  readonly fromVersion: number;

  constructor(fromVersion: number, cause: unknown) {
    super("A gate database migration failed.", { cause });
    this.name = "GateMigrationError";
    this.fromVersion = fromVersion;
  }
}
