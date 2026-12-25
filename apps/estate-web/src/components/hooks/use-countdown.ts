import { useEffect, useState } from "react";

const TICK_MILLISECONDS = 1000;

function secondsUntil(targetTime: number | null): number {
  if (targetTime === null) {
    return 0;
  }
  return Math.max(0, Math.ceil((targetTime - Date.now()) / 1000));
}

/**
 * Whole seconds left until `targetTime` (epoch milliseconds), ticking once
 * a second and stopping at zero. `null` means there is nothing to wait for.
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
