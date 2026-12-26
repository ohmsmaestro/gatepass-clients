import type { ConsoleArea } from "@/api/interfaces/auth";
import type {
  SearchResponse,
  SearchResult,
  SearchResultKind,
} from "@/api/interfaces/search";
import type { StatusTone } from "./status";

/** Fewer letters than this is not a search yet (estate SYSTEM_DESIGN section 10). */
export const SEARCH_MINIMUM_LENGTH = 2;
/** At most this many rows of a section are drawn. */
export const SEARCH_RESULTS_PER_SECTION = 5;
const RECENT_RESULTS_KEPT = 5;
const RECENT_RESULTS_STORAGE_KEY = "gp.search.recent";

/** What a palette row is drawn with on its left. */
export type SearchRowVisual =
  | { kind: "avatar"; tone?: StatusTone }
  | { kind: "icon"; icon: "pass" | "visit" | "house" | "page" | "recent" }
  | { kind: "action"; icon: "watchlist" | "landlord" };

/** One row of the palette, whatever it came from. */
export interface SearchRow {
  key: string;
  title: string;
  subtitle: string;
  /** Where ↵ or a click goes. */
  path: string;
  visual: SearchRowVisual;
  badge?: { label: string; tone: StatusTone };
  /** The key drawn on the right of a quick action: "W". */
  shortcutKey?: string;
}

export interface SearchSection {
  key: string;
  /** The uppercase eyebrow: "PEOPLE". */
  heading: string;
  rows: SearchRow[];
}

/**
 * The page a result opens (estate SYSTEM_DESIGN section 10); `null` for a
 * kind this console does not know or a result without the id it needs.
 */
export function searchResultPath(searchResult: SearchResult): string | null {
  const recordId = encodeURIComponent(searchResult.id);
  switch (searchResult.kind) {
    case "RESIDENT":
    case "HOUSEHOLD_MEMBER": {
      const tenancyId =
        searchResult.tenancyId ??
        (searchResult.kind === "RESIDENT" ? searchResult.id : null);
      return tenancyId ? `/residents/${encodeURIComponent(tenancyId)}` : null;
    }
    case "LANDLORD":
      return `/landlords/${recordId}`;
    case "GUARD":
      return `/guards/${recordId}`;
    case "UNIT":
      return `/units/${encodeURIComponent(searchResult.unitId ?? searchResult.id)}`;
    case "PASS":
    case "VISIT":
      // A pass that was not used yet, or a run of earlier visits, has no
      // one visit to open: the gate log is searched for it instead.
      return searchResult.visitId
        ? `/gate-activity?visit=${encodeURIComponent(searchResult.visitId)}`
        : `/gate-activity?date=LAST_7_DAYS&q=${encodeURIComponent(
            searchResult.title,
          )}`;
    case "PAGE":
      return searchResult.id.startsWith("/") ? searchResult.id : null;
    default:
      return null;
  }
}

const KIND_AVATAR_TONES: Partial<Record<SearchResultKind, StatusTone>> = {
  RESIDENT: "info",
  HOUSEHOLD_MEMBER: "info",
  LANDLORD: "purple",
  GUARD: "neutral",
};

function visualOf(
  searchResult: SearchResult,
  isPerson: boolean,
): SearchRowVisual {
  if (isPerson) {
    return { kind: "avatar", tone: KIND_AVATAR_TONES[searchResult.kind] };
  }
  if (searchResult.kind === "UNIT") {
    return { kind: "icon", icon: "house" };
  }
  if (searchResult.kind === "PAGE") {
    return { kind: "icon", icon: "page" };
  }
  return {
    kind: "icon",
    icon: searchResult.kind === "PASS" ? "pass" : "visit",
  };
}

/** The colour family of each state the platform flags a result with. */
const BADGE_TONES: Record<string, StatusTone> = {
  Inside: "success",
  Active: "success",
  Scheduled: "info",
  Invited: "info",
  Paused: "warning",
  Revoked: "danger",
};

/**
 * The pill beside a row: the state the platform flags ("Inside",
 * "Active", "Invited", "Former"), in its colour; any other state is grey.
 * A resident who lives in the home is flagged with nothing and reads
 * "Resident", as the artboard draws them.
 */
function badgeOf(searchResult: SearchResult): SearchRow["badge"] {
  if (searchResult.badge) {
    return {
      label: searchResult.badge,
      tone: BADGE_TONES[searchResult.badge] ?? "neutral",
    };
  }
  return searchResult.kind === "RESIDENT"
    ? { label: "Resident", tone: "info" }
    : undefined;
}

function rowsOf(
  searchResults: SearchResult[] | undefined,
  sectionKey: string,
  isPerson: boolean,
): SearchRow[] {
  const sectionRows: SearchRow[] = [];
  for (const searchResult of searchResults ?? []) {
    const path = searchResultPath(searchResult);
    if (path && sectionRows.length < SEARCH_RESULTS_PER_SECTION) {
      sectionRows.push({
        key: `${sectionKey}-${searchResult.kind}-${searchResult.id}`,
        title: searchResult.title,
        subtitle: searchResult.subtitle,
        path,
        visual: visualOf(searchResult, isPerson),
        badge: badgeOf(searchResult),
      });
    }
  }
  return sectionRows;
}

/** The platform's sections as palette sections, in server order. */
export function resultSectionsOf(
  searchResponse: SearchResponse | undefined,
): SearchSection[] {
  return [
    {
      key: "people",
      heading: "PEOPLE",
      rows: rowsOf(searchResponse?.people, "people", true),
    },
    {
      key: "houses",
      heading: "HOUSES",
      rows: rowsOf(searchResponse?.houses, "houses", false),
    },
    {
      key: "passes",
      heading: "PASSES & VISITS",
      rows: rowsOf(searchResponse?.passesAndVisits, "passes", false),
    },
  ].filter((searchSection) => searchSection.rows.length > 0);
}

/** Pages the platform suggests ("GO TO"), as rows. */
export function pageRowsOf(searchResponse: SearchResponse | undefined) {
  return rowsOf(searchResponse?.goTo, "page", false);
}

/** A quick action of "GO TO" and the area its page needs. */
interface QuickAction extends SearchRow {
  requiredArea: ConsoleArea;
}

export const SEARCH_QUICK_ACTIONS: readonly QuickAction[] = [
  {
    key: "action-watchlist",
    title: "Add someone to the watchlist",
    subtitle: "Security",
    path: "/watchlist?modal=add",
    visual: { kind: "action", icon: "watchlist" },
    shortcutKey: "W",
    requiredArea: "GATES",
  },
  {
    key: "action-landlord",
    title: "Invite a landlord",
    subtitle: "People & property",
    path: "/landlords?modal=invite",
    visual: { kind: "action", icon: "landlord" },
    shortcutKey: "L",
    requiredArea: "PEOPLE",
  },
];

/** The title cut around the typed words, so the match can be drawn bold. */
export function splitAtMatch(
  title: string,
  search: string,
): { before: string; match: string; after: string } {
  const searchText = search.trim().toLowerCase();
  const matchStart =
    searchText === "" ? -1 : title.toLowerCase().indexOf(searchText);
  if (matchStart === -1) {
    return { before: title, match: "", after: "" };
  }
  const matchEnd = matchStart + searchText.length;
  return {
    before: title.slice(0, matchStart),
    match: title.slice(matchStart, matchEnd),
    after: title.slice(matchEnd),
  };
}

/* Recent: the last results opened in this tab (estate SYSTEM_DESIGN section 10). */

type RecentResult = Pick<SearchRow, "title" | "subtitle" | "path">;

interface StoredRecentResults {
  /** Whose results these are: another person's are never shown. */
  userId: string;
  results: RecentResult[];
}

function readStoredRecentResults(): StoredRecentResults | null {
  try {
    const storedText = sessionStorage.getItem(RECENT_RESULTS_STORAGE_KEY);
    return storedText ? (JSON.parse(storedText) as StoredRecentResults) : null;
  } catch {
    return null;
  }
}

/** The signed-in person's recent results, newest first, as rows. */
export function readRecentRows(userId: string | null): SearchRow[] {
  const storedResults = readStoredRecentResults();
  if (!userId || storedResults?.userId !== userId) {
    return [];
  }
  return (storedResults.results ?? []).map((recentResult) => ({
    ...recentResult,
    key: `recent-${recentResult.path}`,
    visual: { kind: "icon", icon: "recent" },
  }));
}

/** Remembers an opened result: titles and addresses only, in this tab. */
export function rememberRecentResult(
  userId: string | null,
  openedRow: SearchRow,
) {
  if (!userId) {
    return;
  }
  const earlierResults =
    readStoredRecentResults()?.userId === userId
      ? (readStoredRecentResults()?.results ?? [])
      : [];
  const results = [
    {
      title: openedRow.title,
      subtitle: openedRow.subtitle,
      path: openedRow.path,
    },
    ...earlierResults.filter(
      (recentResult) => recentResult.path !== openedRow.path,
    ),
  ].slice(0, RECENT_RESULTS_KEPT);
  try {
    sessionStorage.setItem(
      RECENT_RESULTS_STORAGE_KEY,
      JSON.stringify({ userId, results } satisfies StoredRecentResults),
    );
  } catch {
    // Storage is full or blocked: the palette works without "Recent".
  }
}
