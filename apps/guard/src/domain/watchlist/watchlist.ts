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

/** The two reads the matcher needs; both are indexed lookups on the cache. */
export interface WatchlistLookups {
  byName(normalisedName: string): WatchlistEntry[];
  byPlate(normalisedPlate: string): WatchlistEntry[];
}

/**
 * Checks a visitor against the estate's watchlist by full name and by
 * plate (GRD-153). A first name alone never matches; expired entries never
 * match; `STOP` outranks `WARN`, and at equal strength the name wins.
 */
export function matchWatchlist(
  subject: { name?: string | null; plate?: string | null },
  lookups: WatchlistLookups,
  nowMilliseconds: number,
): WatchlistMatch | null {
  const normalisedName = subject.name ? normaliseName(subject.name) : "";
  const normalisedPlate = subject.plate ? normalisePlate(subject.plate) : "";
  const nameEntry = isMatchableName(normalisedName)
    ? strongestWatchlistEntry(lookups.byName(normalisedName), nowMilliseconds)
    : null;
  const plateEntry =
    normalisedPlate === ""
      ? null
      : strongestWatchlistEntry(
          lookups.byPlate(normalisedPlate),
          nowMilliseconds,
        );
  if (nameEntry !== null && plateEntry !== null) {
    return plateEntry.action === "STOP" && nameEntry.action !== "STOP"
      ? { entry: plateEntry, matchedOn: "PLATE" }
      : { entry: nameEntry, matchedOn: "NAME" };
  }
  if (nameEntry !== null) {
    return { entry: nameEntry, matchedOn: "NAME" };
  }
  return plateEntry === null ? null : { entry: plateEntry, matchedOn: "PLATE" };
}

/** The entries still in force, `STOP` first, then by name: the list on the menu. */
export function activeWatchlist(
  entries: readonly WatchlistEntry[],
  nowMilliseconds: number,
): WatchlistEntry[] {
  return entries
    .filter((entry) => isWatchlistEntryActive(entry, nowMilliseconds))
    .sort((first, second) =>
      first.action === second.action
        ? first.nameOrDescription.localeCompare(second.nameOrDescription)
        : first.action === "STOP"
          ? -1
          : 1,
    );
}
