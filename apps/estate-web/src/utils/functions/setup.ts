import type { SetupChecklist } from "@/api/interfaces/overview";

export const SETUP_PATH = "/setup";
export const OVERVIEW_PATH = "/overview";

/**
 * "Skip to overview" is remembered per estate on this computer
 * (`gp.setupSkipped.{estateId}`); it is a preference, not session data, so
 * it stays when the user signs out.
 */
const SETUP_SKIPPED_STORAGE_PREFIX = "gp.setupSkipped.";
const SETUP_SKIPPED_VALUE = "true";

export function isSetupSkipped(estateId: string): boolean {
  return (
    localStorage.getItem(`${SETUP_SKIPPED_STORAGE_PREFIX}${estateId}`) ===
    SETUP_SKIPPED_VALUE
  );
}

export function markSetupSkipped(estateId: string) {
  localStorage.setItem(
    `${SETUP_SKIPPED_STORAGE_PREFIX}${estateId}`,
    SETUP_SKIPPED_VALUE,
  );
}

export function isSetupComplete(setupChecklist: SetupChecklist): boolean {
  return setupChecklist.done >= setupChecklist.total;
}

/**
 * The landing page after sign-in: the set-up page while the checklist is
 * incomplete and the user has not skipped it on this computer, otherwise
 * the overview.
 */
export function landingPathForSetup(
  setupChecklist: SetupChecklist,
  estateId: string,
): string {
  return isSetupComplete(setupChecklist) || isSetupSkipped(estateId)
    ? OVERVIEW_PATH
    : SETUP_PATH;
}
