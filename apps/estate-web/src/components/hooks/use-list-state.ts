import debounce from "lodash/debounce";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

const SEARCH_PARAMETER = "q";
const PAGE_PARAMETER = "page";
const FIRST_PAGE = 1;
const SEARCH_DEBOUNCE_MILLISECONDS = 300;

interface ListStateOptions<Filters extends Record<string, string>> {
  /** Every filter of the list with its unfiltered value: tab, street, sort. */
  defaults: Filters;
  /**
   * Values a filter may take. A value in the address bar that is not listed
   * falls back to the default; a filter left out accepts any text (an id).
   */
  allowedValues?: { [FilterName in keyof Filters]?: readonly string[] };
  /** Filters that only arrange the rows (sort) and so never empty the list. */
  arrangementFilters?: readonly (keyof Filters)[];
}

function pageNumberOf(pageText: string | null): number {
  const pageNumber = Number(pageText);
  return Number.isInteger(pageNumber) && pageNumber >= FIRST_PAGE
    ? pageNumber
    : FIRST_PAGE;
}

/**
 * The state of a list, kept in the address bar so the list can be linked,
 * reloaded and returned to (estate PRD EST-FR-009): tab and filters under
 * their own names, the search text as `q` and the page as `page`. A value
 * equal to its default is left out of the URL. Changing anything but the
 * page goes back to page 1 and replaces the history entry; changing the
 * page adds one. Typed search text is applied after 300 ms.
 */
export function useListState<Filters extends Record<string, string>>({
  defaults,
  allowedValues,
  arrangementFilters = [],
}: ListStateOptions<Filters>) {
  const [searchParameters, setSearchParameters] = useSearchParams();
  const latestSetSearchParameters = useRef(setSearchParameters);
  latestSetSearchParameters.current = setSearchParameters;
  // The options are read once: a list does not change its filters.
  const listDefaults = useRef(defaults).current;
  const listAllowedValues = useRef(allowedValues).current;
  const listArrangementFilters = useRef(arrangementFilters).current;

  const filters = useMemo(() => {
    const currentFilters: Record<string, string> = {};
    for (const [filterName, defaultValue] of Object.entries(listDefaults)) {
      const urlValue = searchParameters.get(filterName);
      const allowedFilterValues = listAllowedValues?.[filterName];
      const isAllowed =
        urlValue !== null &&
        (allowedFilterValues === undefined ||
          allowedFilterValues.includes(urlValue));
      currentFilters[filterName] = isAllowed ? urlValue : defaultValue;
    }
    return currentFilters as Filters;
  }, [searchParameters, listDefaults, listAllowedValues]);

  const search = searchParameters.get(SEARCH_PARAMETER) ?? "";
  const page = pageNumberOf(searchParameters.get(PAGE_PARAMETER));

  const changeParameters = useCallback(
    (
      changedParameters: Record<string, string>,
      { isPageChange }: { isPageChange: boolean },
    ) => {
      latestSetSearchParameters.current(
        (currentParameters) => {
          const nextParameters = new URLSearchParams(currentParameters);
          for (const [parameterName, parameterValue] of Object.entries(
            changedParameters,
          )) {
            const isDefaultValue =
              parameterValue === "" ||
              parameterValue === listDefaults[parameterName];
            if (isDefaultValue) {
              nextParameters.delete(parameterName);
            } else {
              nextParameters.set(parameterName, parameterValue);
            }
          }
          if (!isPageChange) {
            nextParameters.delete(PAGE_PARAMETER);
          }
          return nextParameters;
        },
        { replace: !isPageChange },
      );
    },
    [listDefaults],
  );

  /* Search: the field shows what was typed; the URL follows 300 ms later. */
  const [searchText, setSearchTextState] = useState(search);
  const lastAppliedSearch = useRef(search);

  const applySearch = useMemo(
    () =>
      debounce((enteredText: string) => {
        const appliedSearch = enteredText.trim();
        lastAppliedSearch.current = appliedSearch;
        changeParameters(
          { [SEARCH_PARAMETER]: appliedSearch },
          { isPageChange: false },
        );
      }, SEARCH_DEBOUNCE_MILLISECONDS),
    [changeParameters],
  );
  useEffect(() => () => applySearch.cancel(), [applySearch]);

  // The browser's Back button changed the search: show it in the field.
  useEffect(() => {
    if (search !== lastAppliedSearch.current) {
      lastAppliedSearch.current = search;
      setSearchTextState(search);
    }
  }, [search]);

  const setSearchText = useCallback(
    (enteredText: string) => {
      setSearchTextState(enteredText);
      applySearch(enteredText);
    },
    [applySearch],
  );

  const setFilter = useCallback(
    <FilterName extends keyof Filters & string>(
      filterName: FilterName,
      filterValue: Filters[FilterName],
    ) => {
      changeParameters({ [filterName]: filterValue }, { isPageChange: false });
    },
    [changeParameters],
  );

  const setPage = useCallback(
    (pageNumber: number) => {
      changeParameters(
        {
          [PAGE_PARAMETER]: pageNumber <= FIRST_PAGE ? "" : String(pageNumber),
        },
        { isPageChange: true },
      );
    },
    [changeParameters],
  );

  /** Back to the unfiltered first page; the arrangement (sort) is kept. */
  const clearFilters = useCallback(() => {
    applySearch.cancel();
    lastAppliedSearch.current = "";
    setSearchTextState("");
    const clearedParameters: Record<string, string> = {
      [SEARCH_PARAMETER]: "",
    };
    for (const filterName of Object.keys(listDefaults)) {
      if (!listArrangementFilters.includes(filterName)) {
        clearedParameters[filterName] = "";
      }
    }
    changeParameters(clearedParameters, { isPageChange: false });
  }, [applySearch, changeParameters, listDefaults, listArrangementFilters]);

  const isFiltered =
    search !== "" ||
    Object.keys(listDefaults).some(
      (filterName) =>
        !listArrangementFilters.includes(filterName) &&
        filters[filterName] !== listDefaults[filterName],
    );

  return {
    filters,
    /** The search text the list is filtered by (from the URL). */
    search,
    /** The search text in the field, possibly not applied yet. */
    searchText,
    page,
    isFiltered,
    setFilter,
    setSearchText,
    setPage,
    clearFilters,
  };
}

interface ReadListPage {
  items: unknown[];
  page: number;
  size: number;
  total: number;
}

/**
 * Sends a list that was read past its last page (its last row was removed
 * elsewhere, or the address names a page that no longer exists) back to
 * the last page that has rows, so a list with rows never reads as empty.
 */
export function usePageWithinTotal(
  listState: { page: number; setPage: (pageNumber: number) => void },
  readList: ReadListPage | undefined,
) {
  const { page, setPage } = listState;
  const isPastLastPage =
    readList !== undefined &&
    readList.page === page &&
    page > FIRST_PAGE &&
    readList.items.length === 0 &&
    readList.total > 0 &&
    readList.size > 0;
  const lastPage = isPastLastPage
    ? Math.ceil(readList.total / readList.size)
    : page;

  useEffect(() => {
    if (isPastLastPage && lastPage < page) {
      setPage(lastPage);
    }
  }, [isPastLastPage, lastPage, page, setPage]);
}
