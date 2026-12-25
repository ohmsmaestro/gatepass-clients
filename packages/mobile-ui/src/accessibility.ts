import { useEffect, useState } from "react";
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
 * Whether the user asked the OS for less motion. Animations (the result
 * badge pop, the pending pulse, sheet slides) are skipped while it is on.
 */
export function useReduceMotion(): boolean {
  const [isReduceMotionEnabled, setReduceMotionEnabled] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((isEnabled) => {
      if (isCurrent) {
        setReduceMotionEnabled(isEnabled);
      }
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotionEnabled,
    );
    return () => {
      isCurrent = false;
      subscription.remove();
    };
  }, []);
  return isReduceMotionEnabled;
}
