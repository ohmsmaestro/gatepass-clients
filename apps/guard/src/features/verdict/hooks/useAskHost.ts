import { guardApi, hasGuardToken } from "../../../data/api/guardApi";

/**
 * "Ask host to allow now" on 76 · Check ID (GuardCheck.dc.html). Online
 * only: the ask needs a guard session the platform knows.
 */
export function canAskHostOnline(): boolean {
  return hasGuardToken();
}

/**
 * Asks the host to allow an early guest in now. Resolves `false` when the
 * ask did not reach the platform, so the guard calls instead.
 */
export async function askHostToAllowEarly(passId: string): Promise<boolean> {
  try {
    await guardApi.askHost(passId, "ALLOW_EARLY");
    return true;
  } catch {
    return false;
  }
}
