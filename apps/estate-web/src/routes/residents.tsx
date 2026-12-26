/** 189 · Residents (WebResidents.dc.html) */
import {
  ArrowDownTrayIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import { plural } from "@gatepass/core";
import { useEffect, useMemo } from "react";
import { getAnnouncementAudiencesApi } from "@/api/announcements";
import type { ResidentListTab } from "@/api/interfaces/residents";
import { RESIDENTS_PAGE_SIZE, getResidentsApi } from "@/api/residents";
import { useExportJob } from "@/components/hooks/use-export-job";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import PageHeader from "@/components/layout/page-header";
import ResidentsTable, {
  RESIDENT_COLUMN_HEADINGS,
} from "@/components/residents/residents-table";
import { Banner } from "@/components/ui/banner";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterChipMenu } from "@/components/ui/filter-chip-menu";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import EstateContext from "@/context/estate-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["residents"];

/**
 * The header's "212 residents" is everyone living on the estate. The list
 * counts households, staff and tenancies per tab; the number of people is
 * the `residents` count of `GET /estate/announcements/audiences`.
 */
const RESIDENT_TOTAL_CACHE_TAGS: readonly string[] = ["residents"];
const NO_PARAMETERS = {};

const ALL_STREETS = "";
const RESIDENT_TABS: readonly ResidentListTab[] = [
  "HOUSEHOLDS",
  "STAFF",
  "PAUSED",
  "ENDED",
];
const LIST_DEFAULTS = {
  tab: "HOUSEHOLDS" as ResidentListTab,
  streetId: ALL_STREETS,
};

/** What a tab says while it has no rows and nothing filters it. */
const EMPTY_TAB_COPY: Record<
  ResidentListTab,
  { title: string; description: string }
> = {
  HOUSEHOLDS: {
    title: "No residents yet",
    description: "They appear here when landlords invite tenants.",
  },
  STAFF: {
    title: "No staff or drivers yet",
    description: "They appear here when tenants add staff in the tenant app.",
  },
  PAUSED: {
    title: "No one is paused",
    description:
      "Households you pause, and staff paused by their tenants, appear here.",
  },
  ENDED: {
    title: "No ended tenancies",
    description: "A tenancy appears here once it has ended.",
  },
};

/**
 * The estate's residents, read-only: tenants by household, staff and
 * drivers, paused and ended. Landlords invite tenants and tenants add
 * their household and staff, so there is no add or edit action anywhere;
 * the estate's one lever, pausing gate access, is on the resident's page.
 * Tab, street, search and page live in the address bar.
 */
const Residents = () => {
  const { streets } = EstateContext.useContainer();
  const exportJob = useExportJob();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: RESIDENT_TABS },
  });
  const { tab, streetId } = listState.filters;

  const ensureStreets = streets.ensure;
  useEffect(() => ensureStreets(), [ensureStreets]);

  const residentsRequest = useFetcher(
    getResidentsApi,
    {
      tab,
      streetId,
      search: listState.search,
      page: listState.page,
    },
    [],
    { cacheKey: "residents", tags: LIST_CACHE_TAGS },
  );
  const audiencesRequest = useFetcher(
    getAnnouncementAudiencesApi,
    NO_PARAMETERS,
    [],
    { cacheKey: "resident-total", tags: RESIDENT_TOTAL_CACHE_TAGS },
  );
  const residentTotal = audiencesRequest.response?.residents;
  const { error } = residentsRequest;
  const residentList = residentsRequest.response;
  const tabCounts = residentList?.tabCounts;
  /*
   * A tab the platform does not serve yet answers 404: it reads as a tab
   * with nothing in it, not as a failure.
   */
  const isTabNotServed = error?.status === 404 && tab !== "HOUSEHOLDS";
  // After a failed request the rows on screen belong to an earlier one.
  const shownList = error ? undefined : residentList;
  usePageWithinTotal(listState, shownList);
  const hasSearchOrStreet = listState.search !== "" || streetId !== ALL_STREETS;

  const tabs = useMemo(
    (): SegmentedTab<ResidentListTab>[] => [
      {
        value: "HOUSEHOLDS",
        label: "Households",
        count: tabCounts?.households,
      },
      { value: "STAFF", label: "Staff & drivers", count: tabCounts?.staff },
      { value: "PAUSED", label: "Paused", count: tabCounts?.paused },
      { value: "ENDED", label: "Ended", count: tabCounts?.ended },
    ],
    [tabCounts],
  );

  const streetOptions = useMemo(
    () => [
      { value: ALL_STREETS, label: "All streets" },
      ...(streets.value ?? []).map((street) => ({
        value: street.id,
        label: street.name,
      })),
    ],
    [streets.value],
  );

  function exportResidents() {
    void exportJob.start({
      kind: "RESIDENTS",
      format: "XLSX",
      params: {
        tab,
        ...(streetId ? { streetId } : {}),
        ...(listState.search ? { q: listState.search } : {}),
      },
    });
  }

  const emptyTabCopy = EMPTY_TAB_COPY[tab];
  const emptyTab = (
    <EmptyState
      title={emptyTabCopy.title}
      description={emptyTabCopy.description}
    />
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Residents"
        subtitle={
          tabCounts
            ? `${
                residentTotal === undefined
                  ? ""
                  : `${plural(residentTotal, "resident")} in `
              }${plural(tabCounts.households, "household")}, all invited by their landlords`
            : "All invited by their landlords"
        }
        actions={
          <Button
            variant="outline"
            dimension="md"
            isLoading={exportJob.isExporting}
            onClick={exportResidents}
            leftSlot={() => (
              <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
            )}
          >
            Export
          </Button>
        }
      />

      <Banner tone="info" icon={ShieldCheckIcon}>
        Residents can’t be added here. Landlords invite tenants, and tenants add
        their household and staff. You can pause gate access if you need to.
      </Banner>

      <Card isPadded={false}>
        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Residents by kind"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="residents-search"
              placeholder="Name, phone or unit"
              value={listState.searchText}
              onChange={listState.setSearchText}
            />
          }
        >
          <FilterChipMenu
            label="Street"
            value={streetId}
            onChange={(chosenStreetId) =>
              listState.setFilter("streetId", chosenStreetId)
            }
            options={streetOptions}
            menuAlignment="right"
          />
        </ListToolbar>

        {isTabNotServed ? (
          emptyTab
        ) : error ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the residents."
            }
            onRetry={() => void residentsRequest.makeRequest()}
            traceId={error.traceId}
          />
        ) : shownList === undefined ? (
          <TableSkeleton
            columns={RESIDENT_COLUMN_HEADINGS}
            rows={7}
            label="Loading the residents"
          />
        ) : shownList.items.length === 0 ? (
          hasSearchOrStreet ? (
            <EmptyState
              title="No residents match"
              description="No resident on this tab matches the search and street."
              action={
                <Button
                  variant="outline"
                  dimension="md"
                  onClick={listState.clearFilters}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            emptyTab
          )
        ) : (
          <>
            <div
              aria-busy={residentsRequest.isLoading}
              className={
                residentsRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={residentsRequest.isLoading} />
              <ResidentsTable residentRows={shownList.items} />
            </div>
            <TableFooter>
              <Pagination
                page={shownList.page}
                pageSize={shownList.size || RESIDENTS_PAGE_SIZE}
                totalRows={shownList.total}
                onPageChange={listState.setPage}
                rowsLabel={shownList.total === 1 ? "resident" : "residents"}
              />
            </TableFooter>
          </>
        )}
      </Card>
    </div>
  );
};

export default Residents;
