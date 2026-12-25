import { serverNow } from "../../../lib/serverClock";

/** A revoke can be undone for this long after `revokedAt` (platform `PASS_UNDO_WINDOW_PASSED`). */
export const UNDO_WINDOW_MILLISECONDS = 10_000;

/**
 * When the undo window of a revoked pass closes, on the phone's own clock
 * (epoch milliseconds), or `null` when the pass is not revoked. `revokedAt`
 * is the platform's time, so the phone's clock offset is taken out.
 */
export function undoDeadline(pass: {
  status: string;
  revokedAt?: string | null;
}): number | null {
  if (pass.status !== "REVOKED" || !pass.revokedAt) {
    return null;
  }
  const revokedAt = Date.parse(pass.revokedAt);
  if (Number.isNaN(revokedAt)) {
    return null;
  }
  const clockOffset = serverNow().getTime() - Date.now();
  return revokedAt + UNDO_WINDOW_MILLISECONDS - clockOffset;
}
