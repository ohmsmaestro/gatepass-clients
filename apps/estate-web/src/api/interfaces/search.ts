import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/search?q=`: 162 · Global search over the overview. One
 * typed result; subtitles never hold a rent amount and household phones
 * arrive masked. `badge` is the short state drawn as a pill beside the
 * row ("Inside", "Active", "Invited"); most rows have none.
 */
export type SearchResult = Schema<"EstateSearchResult">;
export type SearchResultKind = SearchResult["kind"];

/** The sections, each empty when the caller's role may not see it. */
export type SearchResponse = Schema<"EstateSearchResponse">;

export interface SearchQuery {
  search: string;
}
