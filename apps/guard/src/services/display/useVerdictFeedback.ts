import { useIsFocused } from "@react-navigation/native";
import { useEffect } from "react";
import { holdMaximumBrightness } from "./screenBrightness";
import { type VerdictHapticTone, playVerdictHaptic } from "./verdictHaptics";

/**
 * What a verdict screen does besides drawing itself (GRD-107): the window
 * goes to full brightness while the screen is in front and back to the
 * phone's own level when it is left or covered, and the tone's haptic
 * pattern plays once when the verdict appears (again if the verdict itself
 * changes: a Check the host answers becomes Allow).
 */
export function useVerdictFeedback(tone: VerdictHapticTone): void {
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) {
      return undefined;
    }
    return holdMaximumBrightness();
  }, [isFocused]);
  useEffect(() => {
    playVerdictHaptic(tone);
  }, [tone]);
}
