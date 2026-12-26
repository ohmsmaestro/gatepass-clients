import * as Brightness from "expo-brightness";

/**
 * Brightness of this app's window (never the phone's own setting, so no
 * permission is needed and nothing outlives the app).
 *
 * Two things ask for a level: a verdict screen in focus wants the maximum,
 * so the guard can read the word in sunlight (GRD-107), and the scanner
 * left alone for two minutes wants a dim screen (GRD-138). A verdict always
 * wins. With no request the window follows the phone's setting again.
 *
 * Nothing here is awaited by a caller and nothing throws: a phone that
 * cannot change its brightness verifies exactly as before.
 */
const MAXIMUM_BRIGHTNESS = 1;
const DIMMED_BRIGHTNESS = 0.05;

type BrightnessLevel = "system" | "dimmed" | "maximum";

let verdictHolderCount = 0;
let isDimRequested = false;
let appliedLevel: BrightnessLevel = "system";
let pendingChange: Promise<void> = Promise.resolve();

function wantedLevel(): BrightnessLevel {
  if (verdictHolderCount > 0) {
    return "maximum";
  }
  return isDimRequested ? "dimmed" : "system";
}

async function applyLevel(level: BrightnessLevel): Promise<void> {
  if (level === "system") {
    await Brightness.restoreSystemBrightnessAsync();
    return;
  }
  await Brightness.setBrightnessAsync(
    level === "maximum" ? MAXIMUM_BRIGHTNESS : DIMMED_BRIGHTNESS,
  );
}

/** Changes are applied one after another, each to the level wanted then. */
function scheduleChange(): void {
  pendingChange = pendingChange.then(async () => {
    const level = wantedLevel();
    if (level === appliedLevel) {
      return;
    }
    try {
      await applyLevel(level);
      appliedLevel = level;
    } catch {
      // No brightness control on this phone or in this build: stay as is.
    }
  });
}

/**
 * Holds the window at full brightness until the returned function is
 * called. Several holders may overlap (one verdict replacing another).
 */
export function holdMaximumBrightness(): () => void {
  verdictHolderCount += 1;
  scheduleChange();
  let isReleased = false;
  return () => {
    if (isReleased) {
      return;
    }
    isReleased = true;
    verdictHolderCount -= 1;
    scheduleChange();
  };
}

/** Dims the window (scanner idle) or lets it follow the phone again. */
export function setScreenDimmed(isDimmed: boolean): void {
  if (isDimRequested === isDimmed) {
    return;
  }
  isDimRequested = isDimmed;
  scheduleChange();
}
