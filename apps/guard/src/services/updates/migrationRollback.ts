import * as SecureStore from "expo-secure-store";
import * as Updates from "expo-updates";
import { shouldRollBackUpdate } from "../../domain/sync/updatePolicy";

/**
 * A database migration that fails after an over-the-air update rolls the
 * update back (guard ARCHITECTURE section 17, GRD-187).
 *
 * `expo-updates` has no call that says "go back". What it has is its error
 * recovery: a fatal JavaScript error raised before the first screen is
 * drawn, by an update that has never started successfully, marks that
 * update as failed and relaunches the newest older bundle that works: the
 * update before it, or the bundle embedded in the installed app when there
 * is none. The failed update is not launched again. This file raises that
 * fatal error on purpose.
 *
 * It is safe because the migrations of a launch run in one transaction
 * (`openGateDatabase.ts`): when one fails the database is untouched, still
 * at the schema the older bundle wrote, with every queued event in it.
 *
 * Bootstrap runs before anything is rendered (the splash is still up), so
 * the error is inside the window in which the recovery acts. An update that
 * had already started successfully once cannot be rolled back this way; the
 * roll-back is asked for once per update and the app then falls through to
 * its "couldn't start" screen.
 */
const ROLL_BACK_STORAGE_KEY = "gatepass.guard.rollBackRequestedFor";

interface FatalErrorReporter {
  reportFatalError(error: unknown): void;
}

/**
 * Asks for the roll-back when one is possible. Resolves `true` when the
 * fatal error was raised: the caller must then draw nothing and wait for
 * the relaunch. Resolves `false` when there is nothing to roll back to.
 */
export async function rollBackUpdateAfterFailedMigration(
  migrationError: unknown,
): Promise<boolean> {
  const errorUtils = (globalThis as { ErrorUtils?: FatalErrorReporter })
    .ErrorUtils;
  if (errorUtils === undefined) {
    return false;
  }
  let rollBackRequestedForUpdateId: string | null;
  try {
    rollBackRequestedForUpdateId = await SecureStore.getItemAsync(
      ROLL_BACK_STORAGE_KEY,
    );
  } catch {
    rollBackRequestedForUpdateId = null;
  }
  const updateId = Updates.updateId;
  if (
    !shouldRollBackUpdate({
      isUpdatesEnabled: Updates.isEnabled,
      isEmbeddedBundle: Updates.isEmbeddedLaunch,
      isEmergencyLaunch: Updates.isEmergencyLaunch,
      updateId,
      rollBackRequestedForUpdateId,
    }) ||
    updateId === null
  ) {
    return false;
  }
  try {
    await SecureStore.setItemAsync(ROLL_BACK_STORAGE_KEY, updateId);
  } catch {
    // Without the note a roll-back that does not take could repeat: do not
    // start one.
    return false;
  }
  errorUtils.reportFatalError(migrationError);
  return true;
}
