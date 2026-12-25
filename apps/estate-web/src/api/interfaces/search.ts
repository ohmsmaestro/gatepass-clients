import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/search?q=`: 162 · Global search over the overview. One
 * typed result; subtitles never hold a rent amount and household phones
 * arrive masked. The artboard draws a badge on a row ("Inside",
 * "Resident") that the contract does not carry yet: `badge` is drawn when
 * the platform sends it.
 */
export type SearchResult = Schema<"EstateSearchResult"> & {
  badge?: string | null;
};
export type SearchResultKind = SearchResult["kind"];

/** The sections, each empty when the caller's role may not see it. */
export interface SearchResponse {
  people: SearchResult[];
  houses: SearchResult[];
  passesAndVisits: SearchResult[];
  goTo: SearchResult[];
}

export interface SearchQuery {
  search: string;
}
