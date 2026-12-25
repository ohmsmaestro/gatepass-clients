/**
 * Merging the platform's log of the shift into the phone's own (GRD-174).
 * Pure: no React Native, no database.
 */

/** The fields the merge reads; the phone's rows and the platform's both have them. */
export interface MergeableLogEntry {
  eventId: string;
  atMilliseconds: number;
  kind: string;
}

/** Two rows this close together, of one kind, are the same happening. */
const SAME_EVENT_MILLISECONDS = 1_000;

/**
 * The phone's rows, plus the platform's rows the phone does not have (what
 * another gate phone or the estate office recorded), newest first. A
 * platform row is the phone's own when the ids match, or when a row of the
 * same kind sits within a second of it: the phone's wording and its
 * "waiting to upload" mark win.
 */
export function mergeShiftLog<
  LocalEntry extends MergeableLogEntry,
  PlatformEntry extends MergeableLogEntry,
>(
  localEntries: readonly LocalEntry[],
  platformEntries: readonly PlatformEntry[],
  fromMilliseconds: number,
): (LocalEntry | PlatformEntry)[] {
  const localIds = new Set(localEntries.map((entry) => entry.eventId));
  const added: PlatformEntry[] = [];
  for (const platformEntry of platformEntries) {
    if (
      platformEntry.atMilliseconds < fromMilliseconds ||
      localIds.has(platformEntry.eventId) ||
      added.some((entry) => entry.eventId === platformEntry.eventId)
    ) {
      continue;
    }
    const isLocalTwin = localEntries.some(
      (localEntry) =>
        localEntry.kind === platformEntry.kind &&
        Math.abs(localEntry.atMilliseconds - platformEntry.atMilliseconds) <=
          SAME_EVENT_MILLISECONDS,
    );
    if (!isLocalTwin) {
      added.push(platformEntry);
    }
  }
  return [...localEntries, ...added].sort(
    (first, second) => second.atMilliseconds - first.atMilliseconds,
  );
}
