/**
 * The browser-tab title: `Gatepass Estate · <page>`, with an optional
 * prefix in front while something needs the user ("(!) " during an
 * emergency alert the user has not opened; estate SYSTEM_DESIGN 5.5).
 * Pages set the page part, the shell sets the prefix; either change
 * rewrites the title.
 */
const TITLE_BASE = "Gatepass Estate";

let screenTitle = "";
let titlePrefix = "";

function writeDocumentTitle() {
  const pageTitle = screenTitle ? `${TITLE_BASE} · ${screenTitle}` : TITLE_BASE;
  document.title = `${titlePrefix}${pageTitle}`;
}

/** The page part of the title: "Incidents". */
export function setScreenTitle(nextScreenTitle: string): void {
  screenTitle = nextScreenTitle;
  writeDocumentTitle();
}

/** Text put in front of the title; an empty string removes it. */
export function setDocumentTitlePrefix(nextTitlePrefix: string): void {
  if (titlePrefix === nextTitlePrefix) {
    return;
  }
  titlePrefix = nextTitlePrefix;
  writeDocumentTitle();
}
