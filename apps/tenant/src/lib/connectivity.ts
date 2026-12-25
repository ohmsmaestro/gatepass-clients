import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";

interface ConnectivityState {
  /** False once the phone reports no connection, or the internet as unreachable. */
  isOnline: boolean;
  setOnline: (isOnline: boolean) => void;
}

/** Whether the phone can reach the internet. Starts optimistic. */
export const useConnectivityStore = create<ConnectivityState>()((setState) => ({
  isOnline: true,
  setOnline(isOnline) {
    setState({ isOnline });
  },
}));

/** `true` while the phone has a connection. */
export function useIsOnline(): boolean {
  return useConnectivityStore((connectivity) => connectivity.isOnline);
}

function isReachable(connection: {
  isConnected: boolean | null;
  isInternetReachable: boolean | null;
}): boolean {
  // `null` means "not known yet"; only a definite "no" counts as offline.
  return (
    connection.isConnected !== false && connection.isInternetReachable !== false
  );
}

/** Asks the OS again ("Try again" on 30). Resolves the fresh answer. */
export async function recheckConnectivity(): Promise<boolean> {
  const connection = await NetInfo.refresh();
  const isOnline = isReachable(connection);
  useConnectivityStore.getState().setOnline(isOnline);
  return isOnline;
}

/**
 * Wires NetInfo to the connectivity store and to TanStack Query's
 * `onlineManager` (paused queries resume on reconnect), and `AppState` to
 * its `focusManager` (stale queries refetch when the app returns to the
 * foreground). Mounted once, by App.tsx.
 *
 * Not done here (TEN-115): the two-failed-requests heuristic and the
 * server clock offset.
 */
export function useConnectivityWiring(): void {
  useEffect(() => {
    const stopListening = NetInfo.addEventListener((connection) => {
      const isOnline = isReachable(connection);
      useConnectivityStore.getState().setOnline(isOnline);
      onlineManager.setOnline(isOnline);
    });
    const appStateSubscription = AppState.addEventListener(
      "change",
      (appState) => {
        focusManager.setFocused(appState === "active");
      },
    );
    return () => {
      stopListening();
      appStateSubscription.remove();
    };
  }, []);
}
