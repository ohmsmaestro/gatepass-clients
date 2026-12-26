import { useEffect, useState } from "react";
import { setScreenDimmed } from "../../../services/display/screenBrightness";
import {
  millisecondsSinceGuardActivity,
  onGuardActivity,
} from "../../../services/updates/guardActivity";

/** The scanner dims after this long without a touch or a code read. */
const DIM_AFTER_MILLISECONDS = 2 * 60_000;
const CHECK_MILLISECONDS = 5_000;

/**
 * 74 stays awake all shift, so it dims itself after two minutes left alone
 * (GRD-138) and comes back at the first touch or code read. Only the
 * window brightness changes: the camera, the keypad and verification work
 * exactly the same on a dim screen, and the touch that wakes it is still
 * delivered to whatever was touched.
 *
 * `isEnabled` is false while the scanner is not the screen in front, and
 * in design preview, where touches are not reported.
 */
export function useScannerDim(isEnabled: boolean): void {
  const [isDimmed, setIsDimmed] = useState(false);

  useEffect(() => {
    if (!isEnabled) {
      setIsDimmed(false);
      return undefined;
    }
    const stopListening = onGuardActivity(() => setIsDimmed(false));
    const checkTimer = setInterval(() => {
      if (millisecondsSinceGuardActivity() >= DIM_AFTER_MILLISECONDS) {
        setIsDimmed(true);
      }
    }, CHECK_MILLISECONDS);
    return () => {
      clearInterval(checkTimer);
      stopListening();
    };
  }, [isEnabled]);

  useEffect(() => {
    setScreenDimmed(isEnabled && isDimmed);
    return () => setScreenDimmed(false);
  }, [isEnabled, isDimmed]);
}
