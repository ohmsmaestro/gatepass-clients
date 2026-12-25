import { useEffect, useState } from "react";

const TICK_MILLISECONDS = 1000;

function secondsUntil(targetTime: number | null): number {
  if (targetTime === null) {
    return 0;
  }
  return Math.max(0, Math.ceil((targetTime - Date.now()) / TICK_MILLISECONDS));
}

/**
 * Whole seconds left until `targetTime` (epoch milliseconds), ticking once a
 * second and stopping at zero. Pass `null` when there is nothing to wait for.
 */
export function useCountdown(targetTime: number | null): number {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    secondsUntil(targetTime),
  );

  useEffect(() => {
    setSecondsLeft(secondsUntil(targetTime));
    if (targetTime === null || targetTime <= Date.now()) {
      return undefined;
    }
    const intervalHandle = setInterval(() => {
      const nextSecondsLeft = secondsUntil(targetTime);
      setSecondsLeft(nextSecondsLeft);
      if (nextSecondsLeft === 0) {
        clearInterval(intervalHandle);
      }
    }, TICK_MILLISECONDS);
    return () => clearInterval(intervalHandle);
  }, [targetTime]);

  return secondsLeft;
}
