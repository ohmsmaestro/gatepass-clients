import { useEffect, useState } from "react";
import { useIsOnline } from "../../../lib/connectivity";
import { Main } from "./Main";
import { Offline } from "./Offline";

/** Offline mode (30) replaces Home once the phone has been offline this long. */
const OFFLINE_MODE_DELAY_MILLISECONDS = 3_000;

/**
 * The Home tab: Tenant home (16) with a connection, No internet (30)
 * after 3 seconds without one, and Home again the moment it returns.
 */
export function HomeTab() {
  const isOnline = useIsOnline();
  const [isOfflineMode, setOfflineMode] = useState(false);

  useEffect(() => {
    if (isOnline) {
      setOfflineMode(false);
      return undefined;
    }
    const timer = setTimeout(
      () => setOfflineMode(true),
      OFFLINE_MODE_DELAY_MILLISECONDS,
    );
    return () => clearTimeout(timer);
  }, [isOnline]);

  return isOfflineMode ? <Offline /> : <Main />;
}
