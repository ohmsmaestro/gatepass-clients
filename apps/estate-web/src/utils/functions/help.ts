import type { EstateHelp, HelpSearchResult } from "@/api/interfaces/help";

/** Fewer letters than this is not a search yet. */
export const HELP_SEARCH_MINIMUM_LENGTH = 2;

/**
 * The release the pipeline built (`VITE_APP_VERSION`); a build made
 * without one, such as a developer's, says so instead of inventing one.
 */
export const APP_VERSION_LABEL = import.meta.env.VITE_APP_VERSION
  ? `Version ${import.meta.env.VITE_APP_VERSION}`
  : "Development build";

/** "6 articles →" on a guide card. */
export function articleCountLabel(articles: number): string {
  return `${articles} ${articles === 1 ? "article" : "articles"}`;
}

/**
 * The guides and questions whose titles hold the typed words: what the
 * hero's search shows in the design preview, and when a platform without
 * `GET /estate/help/search` answers 404.
 */
export function filterHelpTitles(
  estateHelp: EstateHelp | undefined,
  search: string,
): HelpSearchResult[] {
  const searchText = search.trim().toLowerCase();
  if (!estateHelp || searchText === "") {
    return [];
  }
  return [
    ...estateHelp.categories
      .filter((category) =>
        `${category.title} ${category.description}`
          .toLowerCase()
          .includes(searchText),
      )
      .map((category) => ({
        kind: "ARTICLE" as const,
        title: category.title,
        snippet: category.description,
        url: category.url,
      })),
    ...estateHelp.faqs
      .filter((faq) => faq.question.toLowerCase().includes(searchText))
      .map((faq) => ({
        kind: "FAQ" as const,
        title: faq.question,
        snippet: "",
        url: faq.url,
      })),
  ];
}
