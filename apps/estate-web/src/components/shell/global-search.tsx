/** 162 · Global search over the overview (WebSearch.dc.html) */
import { Dialog, Transition } from "@headlessui/react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import debounce from "lodash/debounce";
import {
  Fragment,
  type KeyboardEvent as ReactKeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { searchEstateApi } from "@/api/search";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useNavigationLinks } from "@/components/hooks/use-navigation-links";
import { useOverlay } from "@/components/hooks/use-overlay";
import AuthContext from "@/context/auth-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  SEARCH_MINIMUM_LENGTH,
  SEARCH_QUICK_ACTIONS,
  type SearchRow,
  type SearchSection,
  pageRowsOf,
  readRecentRows,
  rememberRecentResult,
  resultSectionsOf,
} from "@/utils/functions/search";
import SearchResultRow from "./search-result-row";
import { track } from "@/utils/functions/track";

const PANEL_VALUE = "search";
const SEARCH_DEBOUNCE_MILLISECONDS = 200;
const LIST_ID = "global-search-results";
const OPTION_ID_PREFIX = "global-search-option-";

/** Whether the keyboard is typing into something, so "/" is a character. */
function isTypingTarget(eventTarget: EventTarget | null): boolean {
  if (!(eventTarget instanceof HTMLElement)) {
    return false;
  }
  return (
    eventTarget.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(eventTarget.tagName)
  );
}

/**
 * `?panel=search`: the command palette, 640 px, on the 40% scrim. It
 * opens from the top-bar box, ⌘K / Ctrl+K, or "/" when no field has the
 * focus, over whichever page is open. Two letters or more search people,
 * houses, plates and pass codes on the platform, which leaves out what
 * the role may not see; "GO TO" holds the quick actions and pages the
 * role's areas allow. ↑↓ move, ↵ opens, esc closes. The quick actions'
 * keys work with Alt held, because a bare letter is search text.
 */
const GlobalSearch = () => {
  const panel = useOverlay("panel");
  const navigate = useNavigate();
  const { can, user } = AuthContext.useContainer();
  const navigationLinks = useNavigationLinks();
  const isOpen = panel.value === PANEL_VALUE;
  const { open: openPanel } = panel;
  const userId = user?.id ?? null;

  const [searchText, setSearchText] = useState("");
  /** The words the results are for; follows the field 200 ms later. */
  const [search, setSearch] = useState("");
  const [activeRowNumber, setActiveRowNumber] = useState(0);
  const [recentRows, setRecentRows] = useState<SearchRow[]>([]);
  const listReference = useRef<HTMLDivElement>(null);
  /** Set by ⌘K or "/": tells `search_opened` how the palette was opened. */
  const wasOpenedByShortcut = useRef(false);

  const isSearching = search.length >= SEARCH_MINIMUM_LENGTH;
  const searchRequest = useFetcher(
    searchEstateApi,
    { search: isOpen && isSearching ? search : "" },
    ["search"],
  );

  const applySearch = useMemo(
    () =>
      debounce((enteredText: string) => {
        setSearch(enteredText.trim());
        setActiveRowNumber(0);
      }, SEARCH_DEBOUNCE_MILLISECONDS),
    [],
  );
  useEffect(() => () => applySearch.cancel(), [applySearch]);

  // Each opening starts empty, with the person's recent results.
  useEffect(() => {
    if (isOpen) {
      applySearch.cancel();
      setSearchText("");
      setSearch("");
      setActiveRowNumber(0);
      setRecentRows(readRecentRows(userId));
      track("search_opened", {
        via: wasOpenedByShortcut.current ? "shortcut" : "button",
      });
    }
    wasOpenedByShortcut.current = false;
  }, [isOpen, userId, applySearch]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isCommandK =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const isSlash =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTypingTarget(event.target) &&
        // An open dialog owns the keyboard.
        document.querySelector('[role="dialog"]') === null;
      if (isCommandK || isSlash) {
        event.preventDefault();
        wasOpenedByShortcut.current = true;
        openPanel(PANEL_VALUE);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [openPanel]);

  const quickActions = useMemo(
    () =>
      SEARCH_QUICK_ACTIONS.filter((quickAction) =>
        can(quickAction.requiredArea),
      ),
    [can],
  );

  const { error } = searchRequest;
  // The platform has no search yet (404): the palette still goes to pages.
  const isSearchNotServed = error?.status === 404;
  const searchResponse =
    isSearching && !error ? searchRequest.response : undefined;
  const isFirstSearch =
    isSearching && searchRequest.isLoading && searchResponse === undefined;

  const sections = useMemo((): SearchSection[] => {
    const searchWords = search.toLowerCase();
    const resultSections = isSearching ? resultSectionsOf(searchResponse) : [];

    // "GO TO": quick actions always, then pages by name as the user types.
    const goToRows: SearchRow[] = [...quickActions];
    if (searchWords !== "") {
      for (const navigationLink of navigationLinks) {
        if (navigationLink.name.toLowerCase().includes(searchWords)) {
          goToRows.push({
            key: `page-${navigationLink.href}`,
            title: navigationLink.name,
            subtitle: navigationLink.group ?? "Go to page",
            path: navigationLink.href,
            visual: { kind: "icon", icon: "page" },
          });
        }
      }
      for (const pageRow of pageRowsOf(searchResponse)) {
        // The platform may name a page the navigation already listed, or
        // one this role has no link to: only known, new pages are added.
        const isKnownPage = navigationLinks.some(
          (navigationLink) => navigationLink.href === pageRow.path,
        );
        const isListed = goToRows.some(
          (goToRow) => goToRow.path === pageRow.path,
        );
        if (isKnownPage && !isListed) {
          goToRows.push(pageRow);
        }
      }
    }

    return [
      ...(searchWords === "" && recentRows.length > 0
        ? [{ key: "recent", heading: "RECENT", rows: recentRows }]
        : []),
      ...resultSections,
      ...(goToRows.length > 0
        ? [{ key: "go-to", heading: "GO TO", rows: goToRows }]
        : []),
    ];
  }, [
    search,
    isSearching,
    searchResponse,
    quickActions,
    navigationLinks,
    recentRows,
  ]);

  const allRows = useMemo(
    () => sections.flatMap((searchSection) => searchSection.rows),
    [sections],
  );
  const shownActiveRowNumber = Math.min(
    activeRowNumber,
    Math.max(0, allRows.length - 1),
  );
  const activeRow = allRows[shownActiveRowNumber];
  const hasNoMatch =
    isSearching &&
    !searchRequest.isLoading &&
    !error &&
    searchResponse !== undefined &&
    resultSectionsOf(searchResponse).length === 0 &&
    !allRows.some((searchRow) => searchRow.key.startsWith("page-"));

  // Only the length of what was typed is sent, never the words.
  const searchLength = search.length;
  useEffect(() => {
    if (hasNoMatch) {
      track("search_no_results", { queryLength: searchLength });
    }
  }, [hasNoMatch, searchLength]);

  // The keyboard's row stays in view as it moves.
  useEffect(() => {
    listReference.current
      ?.querySelector(`#${OPTION_ID_PREFIX}${shownActiveRowNumber}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [shownActiveRowNumber]);

  function openRow(searchRow: SearchRow) {
    // Quick actions and pages are always there: only results are "recent".
    if (
      searchRow.visual.kind !== "action" &&
      !searchRow.key.startsWith("page-")
    ) {
      rememberRecentResult(userId, searchRow);
    }
    const openedSection = sections.find((searchSection) =>
      searchSection.rows.includes(searchRow),
    );
    track("search_result_opened", {
      group: openedSection?.key,
      queryLength: search.length,
    });
    // Leaving for the row's page also drops `?panel=search`.
    navigate(searchRow.path);
  }

  function changeSearchText(enteredText: string) {
    setSearchText(enteredText);
    applySearch(enteredText);
  }

  function handleInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.altKey) {
      const quickAction = quickActions.find(
        (candidateAction) =>
          `Key${candidateAction.shortcutKey ?? ""}` === event.code,
      );
      if (quickAction) {
        event.preventDefault();
        openRow(quickAction);
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (allRows.length > 0) {
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActiveRowNumber(
          (shownActiveRowNumber + step + allRows.length) % allRows.length,
        );
      }
    } else if (event.key === "Enter" && activeRow) {
      event.preventDefault();
      openRow(activeRow);
    }
  }

  /** The number of each section's first row in the one list ↑↓ walk. */
  const sectionFirstRowNumbers = sections.map((_, sectionPosition) =>
    sections
      .slice(0, sectionPosition)
      .reduce(
        (rowCount, earlierSection) => rowCount + earlierSection.rows.length,
        0,
      ),
  );

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={panel.close}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-scrim-search" aria-hidden="true" />
        </Transition.Child>
        <div className="fixed inset-0 flex items-start justify-center px-4 pt-20">
          <Dialog.Panel className="flex max-h-[calc(100vh-120px)] w-full max-w-[640px] flex-col overflow-hidden rounded-3xl bg-white shadow-overlay">
            <Dialog.Title className="sr-only">Search</Dialog.Title>
            <div className="flex shrink-0 items-center gap-3 border-b border-line-soft px-5">
              <MagnifyingGlassIcon
                className="h-[18px] w-[18px] shrink-0 text-content-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                role="combobox"
                aria-label="Search"
                aria-expanded="true"
                aria-controls={LIST_ID}
                aria-autocomplete="list"
                aria-activedescendant={
                  activeRow
                    ? `${OPTION_ID_PREFIX}${shownActiveRowNumber}`
                    : undefined
                }
                autoComplete="off"
                spellCheck={false}
                placeholder="Search people, houses, plates and pass codes"
                value={searchText}
                onChange={(event) => changeSearchText(event.target.value)}
                onKeyDown={handleInputKeyDown}
                className="h-[60px] w-full bg-transparent text-[17px] text-content caret-primary-500 placeholder:text-content-muted focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
              />
              <kbd className="rounded-sm border border-line px-1.5 font-body text-tiny text-content-secondary">
                esc
              </kbd>
            </div>

            <div
              ref={listReference}
              className="min-h-0 flex-1 overflow-y-auto py-2"
            >
              <div role="status" className="px-5 text-base">
                {isFirstSearch ? (
                  <p className="py-2 text-content-secondary">Searching…</p>
                ) : hasNoMatch ? (
                  <p className="py-2 text-content-secondary">
                    Nothing matches “{search}”. Try a name, house, plate or pass
                    code.
                  </p>
                ) : error && isSearching ? (
                  <p className="py-2 text-content-secondary">
                    {isSearchNotServed
                      ? "Search isn’t available yet. You can still go to a page."
                      : isAccessDeniedError(error)
                        ? NO_PERMISSION_MESSAGE
                        : "We couldn’t search. Check your connection and keep typing to try again."}
                  </p>
                ) : null}
              </div>

              <div
                id={LIST_ID}
                role="listbox"
                aria-label="Search results"
                aria-busy={searchRequest.isLoading}
              >
                {sections.map((searchSection, sectionPosition) => {
                  const headingId = `global-search-${searchSection.key}`;
                  return (
                    <ul
                      key={searchSection.key}
                      role="group"
                      aria-labelledby={headingId}
                      className="pb-1"
                    >
                      <li
                        id={headingId}
                        role="presentation"
                        className="px-5 pb-1 pt-2 text-tiny font-semibold uppercase tracking-wider text-content-muted"
                      >
                        {searchSection.heading}
                      </li>
                      {searchSection.rows.map((searchRow, rowPosition) => {
                        const thisRowNumber =
                          (sectionFirstRowNumbers[sectionPosition] ?? 0) +
                          rowPosition;
                        return (
                          <SearchResultRow
                            key={searchRow.key}
                            id={`${OPTION_ID_PREFIX}${thisRowNumber}`}
                            searchRow={searchRow}
                            search={search}
                            isActive={thisRowNumber === shownActiveRowNumber}
                            onSelect={() => openRow(searchRow)}
                            onPointerMove={() =>
                              setActiveRowNumber(thisRowNumber)
                            }
                          />
                        );
                      })}
                    </ul>
                  );
                })}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-4 border-t border-line-soft bg-paper-hover px-5 py-2.5 text-sm text-content-secondary">
              <span>
                <kbd className="font-body">↑↓</kbd> to move
              </span>
              <span>
                <kbd className="font-body">↵</kbd> to open
              </span>
              <span className="ml-auto">
                Searches people, houses, plates and pass codes
              </span>
            </div>
          </Dialog.Panel>
        </div>
      </Dialog>
    </Transition>
  );
};

export default GlobalSearch;
