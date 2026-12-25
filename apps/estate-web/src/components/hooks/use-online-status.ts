import { useSyncExternalStore } from "react";
import {
  type OnlineStatus,
  readOnlineStatus,
  subscribeToOnlineStatus,
} from "@/utils/functions/online-status";

/**
 * The browser's connection: `const { isOnline, offlineSince } =
 * useOnlineStatus()`. Read by the offline banner and by submit buttons,
 * which are disabled while offline.
 */
export function useOnlineStatus(): OnlineStatus {
  return useSyncExternalStore(subscribeToOnlineStatus, readOnlineStatus);
}
