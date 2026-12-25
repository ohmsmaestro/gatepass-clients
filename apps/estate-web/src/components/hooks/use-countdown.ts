import { useEffect, useState } from "react";
import { secondsUntilServerTime, serverNow } from "@/utils/functions/dates";

const TICK_MILLISECONDS = 1000;

function secondsUntil(targetTime: number | null): number {
  if (targetTime === null) {
    return 0;
  }
  return secondsUntilServerTime(targetTime);
}

/**
 * Whole seconds left until `targetTime` (epoch milliseconds, measured
 * against the platform's clock: `utils/functions/dates.ts`), ticking once
 * a second and stopping at zero. `null` means there is nothing to wait for.
 */
export function useCountdown(targetTime: number | null): number {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    secondsUntil(targetTime),
  );

  useEffect(() => {
    setSecondsLeft(secondsUntil(targetTime));
    if (targetTime === null || targetTime <= serverNow()) {
      return undefined;
    }
    const intervalId = window.setInterval(() => {
      const remainingSeconds = secondsUntil(targetTime);
      setSecondsLeft(remainingSeconds);
      if (remainingSeconds === 0) {
        window.clearInterval(intervalId);
      }
    }, TICK_MILLISECONDS);
    return () => window.clearInterval(intervalId);
  }, [targetTime]);

  return secondsLeft;
}
