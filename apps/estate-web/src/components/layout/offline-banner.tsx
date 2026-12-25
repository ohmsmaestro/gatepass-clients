/** not designed: the offline banner of every signed-in page (estate PRD EST-FR-006). */
import { SignalSlashIcon } from "@heroicons/react/24/outline";
import { useOnlineStatus } from "@/components/hooks/use-online-status";
import { formatTime } from "@/utils/functions/format";

/**
 * "You’re offline. Showing what was loaded at 2:52 pm.": a strip under
 * the top bar while the browser has no connection. What is on screen
 * stays; submit buttons are disabled (`Button`) until the connection
 * returns. The time is when the connection dropped, which is the latest
 * moment anything on screen can have been loaded.
 */
const OfflineBanner = () => {
  const { isOnline, offlineSince } = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      className="flex shrink-0 items-center justify-center gap-2 border-b border-warning-strong/30 bg-warning-bg px-4 py-2 text-base font-medium text-warning-fg"
    >
      <SignalSlashIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        You’re offline.
        {offlineSince
          ? ` Showing what was loaded at ${formatTime(offlineSince)}.`
          : null}
      </span>
    </div>
  );
};

export default OfflineBanner;
