/**
 * Whether the browser is online, and when it last was (estate
 * SYSTEM_DESIGN 15.2). The console is an online tool: offline it keeps
 * what is on screen, says so in a banner and stops submitting.
 */
export interface OnlineStatus {
  isOnline: boolean;
  /** When the connection dropped; `null` while online. */
  offlineSince: Date | null;
}

let currentStatus: OnlineStatus = {
  isOnline: typeof navigator === "undefined" ? true : navigator.onLine,
  offlineSince:
    typeof navigator !== "undefined" && !navigator.onLine ? new Date() : null,
};
const statusListeners = new Set<() => void>();
let isListeningToBrowser = false;

function updateStatus(isOnline: boolean) {
  if (isOnline === currentStatus.isOnline) {
    return;
  }
  currentStatus = { isOnline, offlineSince: isOnline ? null : new Date() };
  for (const notifyListener of statusListeners) {
    notifyListener();
  }
}

function listenToBrowser() {
  if (isListeningToBrowser || typeof window === "undefined") {
    return;
  }
  isListeningToBrowser = true;
  window.addEventListener("online", () => updateStatus(true));
  window.addEventListener("offline", () => updateStatus(false));
}

export function subscribeToOnlineStatus(notifyListener: () => void) {
  listenToBrowser();
  statusListeners.add(notifyListener);
  return () => {
    statusListeners.delete(notifyListener);
  };
}

export function readOnlineStatus(): OnlineStatus {
  return currentStatus;
}
