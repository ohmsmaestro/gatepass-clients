import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useHideBalances } from "../../../state/securityPreferences";

/**
 * "Hide balances on home" (52): with the switch on, the amounts of Home
 * read "••••" until one of them is tapped, and are masked again whenever
 * the app goes to the background.
 */
export function useBalanceMask(): { isMasked: boolean; reveal: () => void } {
  const hideBalances = useHideBalances();
  const [isRevealed, setRevealed] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState !== "active") {
        setRevealed(false);
      }
    });
    return () => subscription.remove();
  }, []);

  return {
    isMasked: hideBalances && !isRevealed,
    reveal: () => setRevealed(true),
  };
}
