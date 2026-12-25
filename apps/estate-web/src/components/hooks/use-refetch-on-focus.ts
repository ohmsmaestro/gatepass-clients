import { useEffect, useRef } from "react";

/**
 * Runs `refetch` whenever the tab becomes visible again, so a page that was
 * left open shows what changed meanwhile (the set-up checklist after a
 * step was done in another tab).
 */
export function useRefetchOnFocus(refetch: () => void) {
  const latestRefetch = useRef(refetch);
  latestRefetch.current = refetch;

  useEffect(() => {
    function refetchWhenVisible() {
      if (document.visibilityState === "visible") {
        latestRefetch.current();
      }
    }
    document.addEventListener("visibilitychange", refetchWhenVisible);
    return () =>
      document.removeEventListener("visibilitychange", refetchWhenVisible);
  }, []);
}
