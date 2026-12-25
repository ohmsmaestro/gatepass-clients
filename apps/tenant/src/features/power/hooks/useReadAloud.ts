import * as Speech from "expo-speech";
import { useCallback, useEffect, useState } from "react";

/** Slower than normal speech, so the digits can be keyed in while listening. */
const SPEECH_RATE = 0.8;

/**
 * Text to speech for "Read aloud" (46, state C). `isAvailable` stays false
 * when the phone has no speech engine, and the screen hides the tile.
 * Each phrase is its own utterance, so there is a pause between them.
 * A second tap while it speaks stops it; leaving the screen stops it too.
 * Nothing spoken is logged.
 */
export function useReadAloud() {
  const [isAvailable, setIsAvailable] = useState(false);

  useEffect(() => {
    let isMounted = true;
    Speech.getAvailableVoicesAsync().then(
      () => {
        if (isMounted) {
          setIsAvailable(true);
        }
      },
      () => undefined,
    );
    return () => {
      isMounted = false;
      Speech.stop().catch(() => undefined);
    };
  }, []);

  const readAloud = useCallback(async (phrases: readonly string[]) => {
    try {
      if (await Speech.isSpeakingAsync()) {
        await Speech.stop();
        return;
      }
      for (const phrase of phrases) {
        Speech.speak(phrase, { rate: SPEECH_RATE });
      }
    } catch {
      setIsAvailable(false);
    }
  }, []);

  return { isAvailable, readAloud };
}
