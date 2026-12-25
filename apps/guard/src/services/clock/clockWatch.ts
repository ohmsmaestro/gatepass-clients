import { AppState } from "react-native";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { metaRepository } from "../../data/repositories/metaRepository";
import { useDeviceStore } from "../../state/deviceStore";
import { recordMetric, writeLog } from "../telemetry/telemetry";
import {
  clockOffset,
  isClockInDoubt,
  noteClockLook,
  readClock,
} from "./trustedClock";

/**
 * Watches the phone's clock while the app is in front (SYSTEM_DESIGN
 * section 6.6, GRD-117): a wall clock that jumps between two looks a few
 * seconds apart was changed by hand, because the steady clock kept running.
 * `trustedClock` takes the jump out of the offset, so trusted time, the
 * verdict windows and the timers do not move; this file keeps the looks
 * coming, saves the new offset and tells the screens when the clock is in
 * doubt.
 */
const LOOK_INTERVAL_MILLISECONDS = 5_000;
/** A look that came this late may have followed a pause of the steady clock. */
const LATE_LOOK_MILLISECONDS = 3 * LOOK_INTERVAL_MILLISECONDS;

let lookTimer: ReturnType<typeof setInterval> | null = null;
let appStateSubscription: { remove(): void } | null = null;
/** True from the moment the app leaves the foreground until the next look. */
let wasInterrupted = true;
let lastLookElapsedMilliseconds: number | null = null;

async function saveClock(): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return;
  }
  try {
    await gateDatabase.transaction(async (transaction) => {
      await metaRepository.set(transaction, "clock_offset_ms", clockOffset());
      await metaRepository.set(transaction, "clock_doubt", isClockInDoubt());
    });
  } catch {
    // The next sync cycle saves the clock again.
  }
}

function look(): void {
  const { elapsedMilliseconds } = readClock();
  const wasLate =
    lastLookElapsedMilliseconds === null ||
    elapsedMilliseconds - lastLookElapsedMilliseconds > LATE_LOOK_MILLISECONDS;
  lastLookElapsedMilliseconds = elapsedMilliseconds;
  const wasAwakeThroughout =
    !wasInterrupted && !wasLate && AppState.currentState === "active";
  wasInterrupted = AppState.currentState !== "active";
  const wallJumpMilliseconds = noteClockLook(wasAwakeThroughout);
  if (wallJumpMilliseconds === 0) {
    return;
  }
  writeLog({
    level: "warning",
    component: "clock",
    code: wallJumpMilliseconds > 0 ? "clock.moved_forward" : "clock.moved_back",
  });
  recordMetric("clock_offset_ms", clockOffset());
  useDeviceStore.getState().update({ isClockInDoubt: isClockInDoubt() });
  void saveClock();
}

/** Safe to call again. */
export function startClockWatch(): void {
  if (lookTimer !== null) {
    return;
  }
  wasInterrupted = true;
  lastLookElapsedMilliseconds = null;
  look();
  lookTimer = setInterval(look, LOOK_INTERVAL_MILLISECONDS);
  appStateSubscription = AppState.addEventListener("change", (appState) => {
    if (appState !== "active") {
      wasInterrupted = true;
    }
  });
}

export function stopClockWatch(): void {
  if (lookTimer !== null) {
    clearInterval(lookTimer);
    lookTimer = null;
  }
  appStateSubscription?.remove();
  appStateSubscription = null;
}
