import { lagosMinutesOfDay } from "@gatepass/core";
import * as Updates from "expo-updates";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { sessionRepository } from "../../data/repositories/sessionRepository";
import { canApplyUpdate } from "../../domain/sync/updatePolicy";
import { trustedNow } from "../clock/trustedClock";
import { writeLog } from "../telemetry/telemetry";
import { millisecondsSinceGuardActivity } from "./guardActivity";

/**
 * Over-the-air updates (guard ARCHITECTURE section 17, ADR-13, GRD-178).
 * `expo-updates` never checks on its own (`checkAutomatically: "NEVER"` in
 * app.config.ts): this file asks, and only at a moment the rule allows —
 * no guard signed in, or the nightly window on a phone left alone. The
 * update is downloaded and applied in the same moment, so a bundle that
 * was fetched can never load by itself at a restart in the middle of a
 * shift.
 *
 * In a development build and in a build without an update URL the library
 * is disabled and every call here does nothing.
 */
const MINIMUM_CHECK_GAP_MILLISECONDS = 30 * 60_000;

let lastCheckAt: number | null = null;
let isChecking = false;

function isUpdateMoment(): boolean {
  return canApplyUpdate({
    hasGuardSession: sessionRepository.current() !== null,
    hasOpenAlert:
      gateDesk.activeSosAlert() !== null ||
      gateDesk.incomingSosAlert() !== null,
    estateMinutesOfDay: lagosMinutesOfDay(trustedNow()),
    idleMilliseconds: millisecondsSinceGuardActivity(),
  });
}

/**
 * Looks for an update and applies it if this is a moment for one. Called
 * after a sign-out, at start-up and after each sync cycle; at most one
 * check every 30 minutes. Never throws.
 */
export async function applyUpdateIfAllowed(): Promise<void> {
  const nowMilliseconds = globalThis.performance.now();
  if (
    !Updates.isEnabled ||
    isChecking ||
    (lastCheckAt !== null &&
      nowMilliseconds - lastCheckAt < MINIMUM_CHECK_GAP_MILLISECONDS) ||
    !isUpdateMoment()
  ) {
    return;
  }
  isChecking = true;
  lastCheckAt = nowMilliseconds;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return;
    }
    const fetched = await Updates.fetchUpdateAsync();
    // A guard may have signed in while the bundle was downloading.
    if (fetched.isNew && isUpdateMoment()) {
      writeLog({
        level: "info",
        component: "updates",
        code: "updates.applied",
      });
      await Updates.reloadAsync();
    }
  } catch {
    writeLog({
      level: "warning",
      component: "updates",
      code: "updates.failed",
    });
  } finally {
    isChecking = false;
  }
}
