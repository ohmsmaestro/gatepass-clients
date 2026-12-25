/**
 * Watchlist matching on the phone (SYSTEM_DESIGN section 8.3). The
 * normalisation is the platform's: plates upper-cased with spaces and
 * hyphens removed; names lower-cased, trimmed, inner whitespace collapsed,
 * diacritics stripped.
 */
export type WatchlistAction = "STOP" | "WARN";

export interface WatchlistEntry {
  id: string;
  nameOrDescription: string;
  reason: string;
  action: WatchlistAction;
  /** Epoch milliseconds; `null` = permanent. */
  expiresAtMilliseconds: number | null;
}

export interface WatchlistMatch {
  entry: WatchlistEntry;
  matchedOn: "NAME" | "PLATE";
}

const COMBINING_MARKS = /[\u0300-\u036f]/g;

export function normaliseName(name: string): string {
  return name
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function normalisePlate(plate: string): string {
  return plate.toUpperCase().replace(/[\s-]+/g, "");
}

/**
 * A pass token carries a first name only, and a first name alone must not
 * match the watchlist: only a normalised full name (two words or more) does.
 */
export function isMatchableName(normalisedName: string): boolean {
  return normalisedName.includes(" ");
}

export function isWatchlistEntryActive(
  entry: WatchlistEntry,
  nowMilliseconds: number,
): boolean {
  return (
    entry.expiresAtMilliseconds === null ||
    entry.expiresAtMilliseconds > nowMilliseconds
  );
}

/** `STOP` outranks `WARN` when several entries match. */
export function strongestWatchlistEntry(
  entries: readonly WatchlistEntry[],
  nowMilliseconds: number,
): WatchlistEntry | null {
  const activeEntries = entries.filter((entry) =>
    isWatchlistEntryActive(entry, nowMilliseconds),
  );
  return (
    activeEntries.find((entry) => entry.action === "STOP") ??
    activeEntries[0] ??
    null
  );
}
