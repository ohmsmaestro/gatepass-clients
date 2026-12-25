import { formatTime } from "@gatepass/core";
import { copy } from "../../../i18n/en";
import { useSyncStatus } from "../../../services/sync/useSyncStatus";
import { NoteStrip } from "../../../ui/verdict/VerdictLayout";

/**
 * "Not synced since 1:52 pm. Call the host if unsure." on the Allow
 * screens once the last sync is over 30 minutes old (SYSTEM_DESIGN
 * section 9): a cancellation may not have reached this phone.
 */
export function StaleStrip() {
  const syncStatus = useSyncStatus();
  if (!syncStatus.isCacheStale) {
    return null;
  }
  return (
    <NoteStrip
      tone="amber"
      icon="warning"
      text={copy.pass.staleStrip(
        syncStatus.lastSyncAtMilliseconds === null
          ? null
          : formatTime(syncStatus.lastSyncAtMilliseconds),
      )}
    />
  );
}
