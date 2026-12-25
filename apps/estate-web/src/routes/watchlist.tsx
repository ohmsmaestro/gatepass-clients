/** 166 · Watchlist (WebWatchlist.dc.html) */
import { PlusIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  WatchlistEntry,
  WatchlistListResponse,
  WatchlistTab,
} from "@/api/interfaces/watchlist";
import { WATCHLIST_PAGE_SIZE, getWatchlistApi } from "@/api/watchlist";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import PageHeader from "@/components/layout/page-header";
import { Banner } from "@/components/ui/banner";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import AddWatchlistModal from "@/components/watchlist/add-watchlist-modal";
import RemoveWatchlistDialog from "@/components/watchlist/remove-watchlist-dialog";
import WatchlistTable, {
  WATCHLIST_COLUMN_HEADINGS,
} from "@/components/watchlist/watchlist-table";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["watchlist"];

const WATCHLIST_TABS: readonly WatchlistTab[] = ["ACTIVE", "EXPIRED"];
const LIST_DEFAULTS = { tab: "ACTIVE" as WatchlistTab };
const ADD_MODAL = "add";

/** What the list reads as before the platform serves it (404). */
const EMPTY_WATCHLIST: WatchlistListResponse = {
  items: [],
  page: 1,
  size: WATCHLIST_PAGE_SIZE,
  total: 0,
  tabCounts: { active: 0, expired: 0 },
};

/**
 * People and vehicles guards must stop or be warned about. Entries are
 * added here (`?modal=add`, also opened prefilled from a visit or an
 * incident), expire on their own, and an active one can be removed early
 * from its row. An entry is never edited: it is removed and added again.
 * Tab, search and page live in the address bar.
 */
const Watchlist = () => {
  const [searchParameters] = useSearchParams();
  const modal = useOverlay("modal");
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: WATCHLIST_TABS },
  });
  const { tab } = listState.filters;
  /** The entry in the remove confirm; in memory, so a reload has none. */
  const [removedEntry, setRemovedEntry] = useState<WatchlistEntry | null>(null);

  const watchlistRequest = useFetcher(
    getWatchlistApi,
    {
      tab,
      search: listState.search,
      page: listState.page,
    },
    [],
    { cacheKey: "watchlist", tags: LIST_CACHE_TAGS },
  );
  const { error } = watchlistRequest;
  const isNotServed = error?.status === 404;
  // After a failed request the rows on screen belong to an earlier one.
  const shownList = isNotServed
    ? EMPTY_WATCHLIST
    : error
      ? undefined
      : watchlistRequest.response;
  usePageWithinTotal(listState, shownList);
  const tabCounts = shownList?.tabCounts;

  const tabs = useMemo(
    (): SegmentedTab<WatchlistTab>[] => [
      { value: "ACTIVE", label: "Active", count: tabCounts?.active },
      { value: "EXPIRED", label: "Expired", count: tabCounts?.expired },
    ],
    [tabCounts],
  );

  function openAddModal() {
    modal.open(ADD_MODAL);
  }

  const pageSize = shownList?.size || WATCHLIST_PAGE_SIZE;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Watchlist"
        subtitle="People and vehicles guards should stop or warn about"
        actions={
          <Button
            variant="primary"
            dimension="md"
            onClick={openAddModal}
            leftSlot={() => <PlusIcon className="h-4 w-4" aria-hidden="true" />}
          >
            Add to watchlist
          </Button>
        }
      />

      <Banner tone="info" icon={ShieldCheckIcon}>
        When a name, phone number or plate on this list comes up at a gate, the
        guard sees a red warning and the security lead is told.
      </Banner>

      <Card isPadded={false}>
        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Watchlist by status"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="watchlist-search"
              placeholder="Name, phone or plate"
              value={listState.searchText}
              onChange={listState.setSearchText}
            />
          }
        />

        {error && !isNotServed ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the watchlist."
            }
            onRetry={() => void watchlistRequest.makeRequest()}
            traceId={error.traceId}
          />
        ) : shownList === undefined ? (
          <TableSkeleton
            columns={WATCHLIST_COLUMN_HEADINGS}
            rows={4}
            label="Loading the watchlist"
          />
        ) : shownList.items.length === 0 ? (
          listState.search !== "" ? (
            <EmptyState
              title="No one matches"
              description="No entry on this tab matches the search."
              action={
                <Button
                  variant="outline"
                  dimension="md"
                  onClick={listState.clearFilters}
                >
                  Clear search
                </Button>
              }
            />
          ) : tab === "ACTIVE" ? (
            <EmptyState
              title="Nobody is on the watchlist."
              action={
                <Button variant="primary" dimension="md" onClick={openAddModal}>
                  Add to watchlist
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="Nothing has expired yet"
              description="Entries appear here once they end."
            />
          )
        ) : (
          <>
            <div
              aria-busy={watchlistRequest.isLoading}
              className={
                watchlistRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={watchlistRequest.isLoading} />
              <WatchlistTable
                watchlistEntries={shownList.items}
                onRemove={tab === "ACTIVE" ? setRemovedEntry : undefined}
              />
            </div>
            {/* The artboard draws no footer: its four rows fit one page. */}
            {shownList.total > pageSize ? (
              <TableFooter>
                <Pagination
                  page={shownList.page}
                  pageSize={pageSize}
                  totalRows={shownList.total}
                  onPageChange={listState.setPage}
                  rowsLabel={shownList.total === 1 ? "entry" : "entries"}
                />
              </TableFooter>
            ) : null}
          </>
        )}
      </Card>

      <AddWatchlistModal
        isOpen={modal.value === ADD_MODAL}
        visitId={searchParameters.get("visitId")}
        incidentId={searchParameters.get("incidentId")}
        onClose={modal.close}
        onAdded={() => {
          modal.close();
          void watchlistRequest.makeRequest();
        }}
      />
      <RemoveWatchlistDialog
        watchlistEntry={removedEntry}
        onClose={() => setRemovedEntry(null)}
        onRemoved={() => {
          setRemovedEntry(null);
          void watchlistRequest.makeRequest();
        }}
      />
    </div>
  );
};

export default Watchlist;
