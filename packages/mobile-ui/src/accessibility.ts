import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * The largest dynamic-type scale of a dense row (a list row with a value
 * on the right, a stat cell): pass it as `maxFontSizeMultiplier`.
 */
export const DENSE_ROW_MAX_FONT_SIZE_MULTIPLIER = 1.3;

/** Reads a sentence to the screen reader without moving focus. */
export function announce(sentence: string): void {
  if (sentence.length > 0) {
    AccessibilityInfo.announceForAccessibility(sentence);
  }
}

/**
 * The label that makes a screen reader say a code digit by digit:
 * "482 913" → "4 8 2 9 1 3". Used for gate codes, one-time codes and
 * electricity tokens.
 */
export function spellOutCode(code: string): string {
  return code.replace(/\s/g, "").split("").join(" ");
}

/**
 * The OS setting for less motion, read once and kept current by one
 * listener for the whole app, however many components ask.
 */
let isReduceMotionOn = false;
let hasStartedReduceMotionWatch = false;
const reduceMotionListeners = new Set<() => void>();

function setReduceMotionOn(isEnabled: boolean): void {
  if (isReduceMotionOn !== isEnabled) {
    isReduceMotionOn = isEnabled;
    for (const notifyListener of reduceMotionListeners) {
      notifyListener();
    }
  }
}

function subscribeToReduceMotion(notifyListener: () => void): () => void {
  if (!hasStartedReduceMotionWatch) {
    hasStartedReduceMotionWatch = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotionOn)
      .catch(() => undefined);
    AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotionOn,
    );
  }
  reduceMotionListeners.add(notifyListener);
  return () => {
    reduceMotionListeners.delete(notifyListener);
  };
}

/**
 * Whether the user asked the OS for less motion. Animations (the result
 * badge pop, the pending pulse, sheet slides, the press scale of a
 * button) are skipped while it is on.
 */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(subscribeToReduceMotion, () => isReduceMotionOn);
}
