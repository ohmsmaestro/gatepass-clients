/** not designed: "Remove from watchlist" on 166 · Watchlist (WebWatchlist.dc.html) (estate PRD 6.4). */
import { removeWatchlistEntryApi } from "@/api/watchlist";
import type { WatchlistEntry } from "@/api/interfaces/watchlist";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { track } from "@/utils/functions/track";

interface RemoveWatchlistDialogProps {
  /** The entry being removed; `null` while the dialog is closed. */
  watchlistEntry: WatchlistEntry | null;
  onClose: () => void;
  /** The entry is off the list, or was already gone. */
  onRemoved: () => void;
}

/**
 * Confirms before an entry is taken off the watchlist early. There is no
 * undo: the entry is added again if it was a mistake.
 */
const RemoveWatchlistDialog = ({
  watchlistEntry,
  onClose,
  onRemoved,
}: RemoveWatchlistDialogProps) => {
  const removeRequest = useRequest(removeWatchlistEntryApi);

  async function removeEntry() {
    if (!watchlistEntry) {
      return;
    }
    const [, error] = await removeRequest.makeRequest(watchlistEntry.id);
    if (error) {
      if (error.status === 404) {
        NotifyError("This entry was already removed.");
        onRemoved();
        return;
      }
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    track("watchlist_removed", {
      action: watchlistEntry.action,
      hasPhone: Boolean(watchlistEntry.phone),
      hasPlate: Boolean(watchlistEntry.plate),
    });
    NotifySuccess("Removed from the watchlist");
    onRemoved();
  }

  return (
    <Modal
      isOpen={watchlistEntry !== null}
      onClose={onClose}
      title={`Remove ${watchlistEntry?.nameOrDescription ?? "this entry"} from the watchlist?`}
      description="Guards stop seeing this warning within a minute."
      dimensions="md"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            dimension="md"
            isLoading={removeRequest.isLoading}
            onClick={() => void removeEntry()}
          >
            Remove from watchlist
          </Button>
        </>
      }
    />
  );
};

export default RemoveWatchlistDialog;
