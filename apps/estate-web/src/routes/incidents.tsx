/** 168 · Incidents (WebIncidents.dc.html) */
import {
  CalendarIcon,
  ExclamationTriangleIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { INCIDENTS_PAGE_SIZE, getIncidentsApi } from "@/api/incidents";
import type {
  IncidentCategoryFilter,
  IncidentDateRange,
  IncidentListResponse,
  IncidentListTab,
} from "@/api/interfaces/incidents";
import type { LiveFeedEventType } from "@/api/live-feed";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import IncidentsTable, {
  INCIDENT_COLUMN_HEADINGS,
} from "@/components/incidents/incidents-table";
import LogIncidentModal from "@/components/incidents/log-incident-modal";
import PageHeader from "@/components/layout/page-header";
import { Banner } from "@/components/ui/banner";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  type FilterChipOption,
  FilterChipMenu,
} from "@/components/ui/filter-chip-menu";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import LiveCountsContext from "@/context/live-counts-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  emergencyBannerText,
  subscribeToIncidentChanges,
} from "@/utils/functions/incidents";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["incidents"];

const ALL_TYPES = "";
const INCIDENT_TABS: readonly IncidentListTab[] = [
  "OPEN",
  "CLOSED",
  "EMERGENCY",
];
const CATEGORY_OPTIONS: FilterChipOption<IncidentCategoryFilter>[] = [
  { value: ALL_TYPES, label: "All types" },
  { value: "EMERGENCY", label: "Emergency" },
  { value: "GATE", label: "Gate" },
  { value: "VISIT", label: "Visit" },
  { value: "ESTATE", label: "Estate" },
];
const RANGE_OPTIONS: FilterChipOption<IncidentDateRange>[] = [
  { value: "THIS_MONTH", label: "This month" },
  { value: "LAST_30_DAYS", label: "Last 30 days" },
  { value: "LAST_3_MONTHS", label: "Last 3 months" },
  { value: "THIS_YEAR", label: "This year" },
];
const LIST_DEFAULTS = {
  tab: "OPEN" as IncidentListTab,
  category: ALL_TYPES as IncidentCategoryFilter,
  range: "THIS_MONTH" as IncidentDateRange,
};
const LOG_MODAL = "log";

const INCIDENT_EVENTS: readonly LiveFeedEventType[] = [
  "incident.raised",
  "incident.updated",
  "incident.closed",
  "sos.raised",
  "sos.recipient_updated",
];
/** Events that arrive together are answered by one read. */
const REFRESH_SETTLE_MILLISECONDS = 500;

/** What the list reads as before the platform serves it (404). */
const EMPTY_INCIDENT_LIST: IncidentListResponse = {
  items: [],
  page: 1,
  size: INCIDENTS_PAGE_SIZE,
  total: 0,
  tabCounts: { open: 0, closed: 0, emergency: 0 },
};

/** What a tab says while it has no rows and nothing filters it. */
const EMPTY_TAB_TITLES: Record<IncidentListTab, string> = {
  OPEN: "No open incidents.",
  CLOSED: "Nothing has been closed yet.",
  EMERGENCY: "No emergency alerts.",
};

/**
 * Reports and emergency alerts raised on the gate phones, and incidents
 * logged here (`?modal=log`). An open emergency alert is pinned above the
 * table. "Open" holds open and watched incidents, "Closed" closed and
 * cancelled ones, "Emergency alerts" every alert. The list follows the
 * incidents live; tab, type, dates, search and page live in the address
 * bar. After an incident is closed its page returns here with the
 * "Undo" toast (171).
 */
const Incidents = () => {
  const navigate = useNavigate();
  const modal = useOverlay("modal");
  const { refreshLiveCounts } = LiveCountsContext.useContainer();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: {
      tab: INCIDENT_TABS,
      category: CATEGORY_OPTIONS.map((option) => option.value),
      range: RANGE_OPTIONS.map((option) => option.value),
    },
  });
  const { tab, category, range } = listState.filters;

  const incidentsRequest = useFetcher(
    getIncidentsApi,
    {
      tab,
      category,
      range,
      search: listState.search,
      page: listState.page,
    },
    [],
    { cacheKey: "incidents", tags: LIST_CACHE_TAGS },
  );
  const { error } = incidentsRequest;
  const isNotServed = error?.status === 404;
  // After a failed request the rows on screen belong to an earlier one.
  const shownList = isNotServed
    ? EMPTY_INCIDENT_LIST
    : error
      ? undefined
      : incidentsRequest.response;
  usePageWithinTotal(listState, shownList);
  const tabCounts = shownList?.tabCounts;
  const activeEmergency = shownList?.activeEmergency ?? null;
  const isFiltered =
    listState.search !== "" ||
    category !== ALL_TYPES ||
    range !== LIST_DEFAULTS.range;

  const latestRefresh = useRef(() => undefined as void);
  latestRefresh.current = () => void incidentsRequest.makeRequest();
  const refreshTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);
  useTopic(INCIDENT_EVENTS, () => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(
      () => latestRefresh.current(),
      REFRESH_SETTLE_MILLISECONDS,
    );
  });
  useResync(() => latestRefresh.current());
  // "Undo" in the closed toast reopens an incident while the list is open.
  useEffect(
    () => subscribeToIncidentChanges(() => latestRefresh.current()),
    [],
  );

  const tabs = useMemo(
    (): SegmentedTab<IncidentListTab>[] => [
      { value: "OPEN", label: "Open", count: tabCounts?.open },
      { value: "CLOSED", label: "Closed", count: tabCounts?.closed },
      {
        value: "EMERGENCY",
        label: "Emergency alerts",
        count: tabCounts?.emergency,
      },
    ],
    [tabCounts],
  );

  function openLogModal() {
    modal.open(LOG_MODAL);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Incidents"
        subtitle="Reports and emergency alerts raised by guards on the gate phones"
        actions={
          <Button
            variant="primary"
            dimension="md"
            onClick={openLogModal}
            leftSlot={() => <PlusIcon className="h-4 w-4" aria-hidden="true" />}
          >
            Log an incident
          </Button>
        }
      />

      {activeEmergency ? (
        <Banner
          tone="danger"
          icon={ExclamationTriangleIcon}
          action={
            <ButtonLink
              to={`/incidents/${encodeURIComponent(activeEmergency.incidentId)}`}
              variant="danger"
              dimension="sm"
            >
              Open
            </ButtonLink>
          }
        >
          <strong className="font-semibold">
            Emergency alert at {activeEmergency.gateName}
          </strong>{" "}
          · {emergencyBannerText(activeEmergency)}
        </Banner>
      ) : null}

      <Card isPadded={false}>
        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Incidents by status"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="incidents-search"
              placeholder="Search incidents"
              value={listState.searchText}
              onChange={listState.setSearchText}
            />
          }
        >
          <FilterChipMenu
            label="Type"
            value={category}
            onChange={(chosenCategory) =>
              listState.setFilter("category", chosenCategory)
            }
            options={CATEGORY_OPTIONS}
            menuAlignment="right"
          />
          <FilterChipMenu
            label="Dates"
            value={range}
            onChange={(chosenRange) =>
              listState.setFilter("range", chosenRange)
            }
            options={RANGE_OPTIONS}
            icon={CalendarIcon}
            menuAlignment="right"
          />
        </ListToolbar>

        {error && !isNotServed ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the incidents."
            }
            onRetry={() => void incidentsRequest.makeRequest()}
            traceId={error.traceId}
          />
        ) : shownList === undefined ? (
          <TableSkeleton
            columns={INCIDENT_COLUMN_HEADINGS}
            rows={6}
            label="Loading the incidents"
          />
        ) : shownList.items.length === 0 ? (
          isFiltered ? (
            <EmptyState
              title="No incidents match"
              description="No incident on this tab matches the search, type and dates."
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
            <EmptyState title={EMPTY_TAB_TITLES[tab]} />
          )
        ) : (
          <>
            <div
              aria-busy={incidentsRequest.isLoading}
              className={
                incidentsRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={incidentsRequest.isLoading} />
              <IncidentsTable
                incidentRows={shownList.items}
                highlightedIncidentId={activeEmergency?.incidentId ?? null}
              />
            </div>
            <TableFooter>
              <Pagination
                page={shownList.page}
                pageSize={shownList.size || INCIDENTS_PAGE_SIZE}
                totalRows={shownList.total}
                onPageChange={listState.setPage}
                rowsLabel={shownList.total === 1 ? "incident" : "incidents"}
              />
            </TableFooter>
          </>
        )}
      </Card>

      <LogIncidentModal
        isOpen={modal.value === LOG_MODAL}
        onClose={modal.close}
        onLogged={(loggedIncident) => {
          refreshLiveCounts();
          navigate(`/incidents/${encodeURIComponent(loggedIncident.id)}`);
        }}
      />
    </div>
  );
};

export default Incidents;
