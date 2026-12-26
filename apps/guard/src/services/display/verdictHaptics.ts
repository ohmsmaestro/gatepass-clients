import * as Haptics from "expo-haptics";
import { Vibration } from "react-native";
import { create } from "zustand";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { metaRepository } from "../../data/repositories/metaRepository";

/**
 * One haptic pattern per verdict tone (GRD-107), so the guard feels the
 * answer without looking: a tick for Allow, a double for Check, a long
 * buzz for Deny. Switched off from the menu (95); the choice is kept in
 * `meta` and belongs to the phone, not to a guard.
 *
 * `expo-haptics` has no pattern of a chosen length, so the long buzz is
 * the system vibrator. Nothing here is awaited by the verdict and nothing
 * throws.
 */
export type VerdictHapticTone = "allow" | "check" | "deny";

const DOUBLE_GAP_MILLISECONDS = 140;
const LONG_BUZZ_MILLISECONDS = 500;

interface VerdictHapticsStore {
  isEnabled: boolean;
  setEnabled: (isEnabled: boolean) => void;
}

/** On unless the phone's `meta` says otherwise; read again by the menu. */
export const useVerdictHapticsStore = create<VerdictHapticsStore>()(
  (setState) => ({
    isEnabled: true,
    setEnabled: (isEnabled) => setState({ isEnabled }),
  }),
);

/** Reads the saved choice; called once the database is open. */
export function restoreVerdictHaptics(): void {
  useVerdictHapticsStore
    .getState()
    .setEnabled(metaRepository.get("verdict_haptics_off") !== true);
}

/** The menu switch. The screen changes at once; the write follows. */
export async function setVerdictHapticsEnabled(
  isEnabled: boolean,
): Promise<void> {
  useVerdictHapticsStore.getState().setEnabled(isEnabled);
  try {
    await getGateDatabase()?.transaction((transaction) =>
      metaRepository.set(transaction, "verdict_haptics_off", !isEnabled),
    );
  } catch {
    // The choice still holds until the app restarts.
  }
}

function ignoreFailure(): void {
  // A phone without a vibrator, or a build without the module.
}

export function playVerdictHaptic(tone: VerdictHapticTone): void {
  if (!useVerdictHapticsStore.getState().isEnabled) {
    return;
  }
  try {
    if (tone === "allow") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
        ignoreFailure,
      );
      return;
    }
    if (tone === "check") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
        ignoreFailure,
      );
      setTimeout(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(
          ignoreFailure,
        );
      }, DOUBLE_GAP_MILLISECONDS);
      return;
    }
    Vibration.vibrate(LONG_BUZZ_MILLISECONDS);
  } catch {
    ignoreFailure();
  }
}
