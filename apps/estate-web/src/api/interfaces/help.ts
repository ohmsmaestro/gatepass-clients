import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/help`: 207 · Help & support. Guide categories with their
 * article counts and the common questions, each with the address of its
 * article in the help centre.
 */
export type EstateHelp = Schema<"EstateHelp">;
export type HelpCategory = EstateHelp["categories"][number];
export type HelpQuestion = EstateHelp["faqs"][number];

/** `GET /estate/help/search?q=`: the guide search of the hero. */
export type HelpSearchResult = Schema<"EstateHelpSearchResult">;
export type HelpSearchResponse = Schema<"EstateHelpSearchResponse">;

export interface HelpSearchQuery {
  search: string;
}
