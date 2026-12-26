/** 164 · Gate activity (WebGateActivity.dc.html) */
import {
  ArrowDownTrayIcon,
  CalendarIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { addDaysToDayKey, formatDayAndDate, todayDayKey } from "@gatepass/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { GATE_ACTIVITY_PAGE_SIZE, getGateActivityApi } from "@/api/gate";
import type {
  GateActivityResponse,
  GateActivityTab,
} from "@/api/interfaces/gate";
import type { LiveFeedEventType } from "@/api/live-feed";
import GateKpis from "@/components/gate/gate-kpis";
import GateLogTable, {
  GATE_LOG_COLUMN_HEADINGS,
} from "@/components/gate/gate-log-table";
import NewEntriesPill from "@/components/gate/new-entries-pill";
import VisitDrawer from "@/components/gate/visit-drawer";
import { useExportJob } from "@/components/hooks/use-export-job";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import PageHeader from "@/components/layout/page-header";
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
import { StatCardSkeletons } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import EstateContext from "@/context/estate-context";
import RealtimeContext from "@/context/realtime-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatLongWeekday } from "@/utils/functions/format";
import { RefetchHairline } from "@/components/ui/refetch-hairline";
import { track } from "@/utils/functions/track";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["gate"];

const ALL_GATES = "";
/** `date` values that are not a day: today is the default (left out). */
const TODAY = "";
const LAST_7_DAYS = "LAST_7_DAYS";
const PICK_A_DAY = "PICK";
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const GATE_ACTIVITY_TABS: readonly GateActivityTab[] = [
  "ALL",
  "INSIDE",
  "WALK_INS",
  "DELIVERIES",
  "TURNED_AWAY",
];
const LIST_DEFAULTS = {
  tab: "ALL" as GateActivityTab,
  gateId: ALL_GATES,
  date: TODAY,
  unitId: "",
  guardId: "",
};
/** Filters that are also overlay companions elsewhere: the drawer keeps them. */
const KEPT_FILTERS = ["gateId", "unitId", "guardId"] as const;

const GATE_EVENTS: readonly LiveFeedEventType[] = [
  "gate.event",
  "visit.updated",
];
/** Events that arrive together are answered by one read. */
const REFRESH_SETTLE_MILLISECONDS = 500;

/** What the log reads as before the platform serves it (404). */
const EMPTY_LOG: GateActivityResponse = {
  items: [],
  page: 1,
  size: GATE_ACTIVITY_PAGE_SIZE,
  total: 0,
  tabCounts: { all: 0, inside: 0, walkIns: 0, deliveries: 0, turnedAway: 0 },
  kpis: {
    entries: 0,
    changePct: 0,
    insideNow: { visitors: 0, staff: 0, riders: 0 },
    turnedAway: { walkInDeclined: 0, refusedId: 0 },
    avgCheckMs: 0,
    offlinePct: 0,
  },
};

function noonOf(dayKey: string): string {
  return `${dayKey}T12:00:00+01:00`;
}

/**
 * Every entry and refusal the gate phones have logged, newest first, for
 * one day or the last seven. Read-only. Tab, gate, day, search and page
 * live in the address bar, as do the house and guard a link from another
 * page narrows the log to. A row opens the visit drawer (`?visit=`).
 * New entries arrive live: on the first page of the unfiltered Today view
 * the list is read again; anywhere else a pill offers to show them, so
 * rows never move under the reader.
 */
const GateActivity = () => {
  const { gates } = EstateContext.useContainer();
  const { isReconnecting } = RealtimeContext.useContainer();
  const exportJob = useExportJob();
  const visitOverlay = useOverlay("visit", { keptParameters: KEPT_FILTERS });
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: GATE_ACTIVITY_TABS },
  });
  const { tab, gateId, unitId, guardId } = listState.filters;
  const [isPickingDay, setIsPickingDay] = useState(false);
  const [newEntryCount, setNewEntryCount] = useState(0);

  const ensureGates = gates.ensure;
  useEffect(() => ensureGates(), [ensureGates]);

  const today = todayDayKey();
  const yesterday = addDaysToDayKey(today, -1);
  // Anything in `date` that is not a day or the range reads as today.
  const dateFilter =
    listState.filters.date === LAST_7_DAYS ||
    DAY_PATTERN.test(listState.filters.date)
      ? listState.filters.date
      : TODAY;
  const isRange = dateFilter === LAST_7_DAYS;
  const chosenDay = dateFilter === TODAY || isRange ? today : dateFilter;
  const isToday = !isRange && chosenDay === today;

  const gateActivityRequest = useFetcher(
    getGateActivityApi,
    {
      tab,
      gateId,
      unitId,
      guardId,
      date: isRange ? "" : chosenDay,
      from: isRange ? addDaysToDayKey(today, -6) : "",
      to: isRange ? today : "",
      search: listState.search,
      page: listState.page,
    },
    [],
    { tags: LIST_CACHE_TAGS },
  );
  const { error } = gateActivityRequest;
  const refreshLog = gateActivityRequest.makeRequest;
  const isNotServed = error?.status === 404;
  // After a failed request the rows on screen belong to an earlier one.
  const shownLog = isNotServed
    ? EMPTY_LOG
    : error
      ? undefined
      : gateActivityRequest.response;
  usePageWithinTotal(listState, shownLog);
  const tabCounts = shownLog?.tabCounts;

  const hasNarrowing =
    listState.search !== "" ||
    gateId !== ALL_GATES ||
    unitId !== "" ||
    guardId !== "";
  /** The view new entries may be added to without moving anyone's rows. */
  const isLiveView =
    isToday && tab === "ALL" && !hasNarrowing && listState.page === 1;

  const refreshTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);
  function refreshSoon() {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(
      () => void refreshLog(),
      REFRESH_SETTLE_MILLISECONDS,
    );
  }
  useTopic(GATE_EVENTS, (liveFeedEvent) => {
    if (liveFeedEvent.type === "visit.updated") {
      const updatedVisitId = liveFeedEvent.data.visitId;
      if (shownLog?.items.some((row) => row.visitId === updatedVisitId)) {
        refreshSoon();
      }
      return;
    }
    if (isLiveView) {
      refreshSoon();
    } else if (isToday || isRange) {
      setNewEntryCount((currentCount) => currentCount + 1);
    }
  });
  useResync(() => void refreshLog());

  // A list that was just read holds every entry so far.
  const listKey = [
    tab,
    gateId,
    unitId,
    guardId,
    dateFilter,
    listState.search,
    listState.page,
  ].join("|");
  useEffect(() => setNewEntryCount(0), [listKey]);

  // One event per applied change of the filters, none for the first view.
  const hasQuery = listState.search !== "";
  const dateRangeKey =
    dateFilter === TODAY ? "TODAY" : isRange ? LAST_7_DAYS : "DAY";
  const filterKey = [tab, gateId, dateFilter, hasQuery].join("|");
  const trackedFilterKey = useRef(filterKey);
  useEffect(() => {
    if (trackedFilterKey.current === filterKey) {
      return;
    }
    trackedFilterKey.current = filterKey;
    track("gate_activity_filtered", {
      tab,
      hasQuery,
      gateFiltered: gateId !== ALL_GATES,
      date: dateRangeKey,
    });
  }, [filterKey, tab, hasQuery, gateId, dateRangeKey]);

  function showNewEntries() {
    setNewEntryCount(0);
    if (listState.page === 1) {
      void refreshLog();
    } else {
      listState.setPage(1);
    }
  }

  const tabs = useMemo(
    (): SegmentedTab<GateActivityTab>[] => [
      { value: "ALL", label: "All", count: tabCounts?.all },
      { value: "INSIDE", label: "Inside", count: tabCounts?.inside },
      { value: "WALK_INS", label: "Walk-ins", count: tabCounts?.walkIns },
      {
        value: "DELIVERIES",
        label: "Deliveries",
        count: tabCounts?.deliveries,
      },
      {
        value: "TURNED_AWAY",
        label: "Turned away",
        count: tabCounts?.turnedAway,
      },
    ],
    [tabCounts],
  );

  const gateOptions = useMemo(
    () => [
      { value: ALL_GATES, label: "All gates" },
      ...(gates.value ?? [])
        .filter((gate) => gate.status === "ACTIVE" || gate.id === gateId)
        .map((gate) => ({ value: gate.id, label: gate.name })),
    ],
    [gates.value, gateId],
  );

  const isPickedDay =
    !isRange && chosenDay !== today && chosenDay !== yesterday;
  const dateOptions = [
    { value: TODAY, label: "Today" },
    { value: yesterday, label: "Yesterday" },
    { value: LAST_7_DAYS, label: "Last 7 days" },
    ...(isPickedDay
      ? [{ value: chosenDay, label: formatDayAndDate(noonOf(chosenDay)) }]
      : []),
    { value: PICK_A_DAY, label: "Pick a day…" },
  ];

  function chooseDate(chosenValue: string) {
    if (chosenValue === PICK_A_DAY) {
      setIsPickingDay(true);
      return;
    }
    setIsPickingDay(false);
    listState.setFilter("date", chosenValue);
  }

  function exportLog() {
    void exportJob.start({
      kind: "GATE_ACTIVITY",
      format: "CSV",
      params: {
        tab,
        ...(isRange
          ? { from: addDaysToDayKey(today, -6), to: today }
          : { date: chosenDay }),
        ...(gateId ? { gateId } : {}),
        ...(unitId ? { unitId } : {}),
        ...(guardId ? { guardId } : {}),
        ...(listState.search ? { q: listState.search } : {}),
      },
    });
  }

  const activeGateCount = (gates.value ?? []).filter(
    (gate) => gate.status === "ACTIVE",
  ).length;
  const firstRow = shownLog?.items[0];
  /** The house or guard a link narrowed the log to, named from its rows. */
  const scopeChips = [
    ...(unitId
      ? [
          {
            filter: "unitId" as const,
            label: firstRow?.unitLabel ?? "One house",
          },
        ]
      : []),
    ...(guardId
      ? [{ filter: "guardId" as const, label: firstRow?.guard ?? "One guard" }]
      : []),
  ];

  let rowsLabel = shownLog?.total === 1 ? "entry" : "entries";
  if (isToday) {
    rowsLabel += " today";
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gate activity"
        subtitle={
          activeGateCount > 0
            ? `Every entry and exit at ${activeGateCount === 1 ? "the gate" : `all ${activeGateCount} gates`}, synced from the guard phones`
            : "Every entry and exit, synced from the guard phones"
        }
        actions={
          <Button
            variant="outline"
            dimension="md"
            isLoading={exportJob.isExporting}
            onClick={exportLog}
            leftSlot={() => (
              <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
            )}
          >
            Export CSV
          </Button>
        }
      />

      {shownLog ? (
        <GateKpis
          kpis={shownLog.kpis}
          tabCounts={shownLog.tabCounts}
          isToday={isToday}
          comparedWeekday={
            isRange ? undefined : formatLongWeekday(noonOf(chosenDay))
          }
        />
      ) : error ? null : (
        <StatCardSkeletons cards={4} label="Loading the day’s figures" />
      )}

      <Card isPadded={false}>
        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Entries by kind"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="gate-activity-search"
              placeholder="Name, plate or code"
              value={listState.searchText}
              onChange={listState.setSearchText}
            />
          }
        >
          {scopeChips.map((scopeChip) => (
            <button
              key={scopeChip.filter}
              type="button"
              onClick={() => listState.setFilter(scopeChip.filter, "")}
              aria-label={`Stop filtering by ${scopeChip.label}`}
              className="inline-flex h-chip items-center gap-1.5 whitespace-nowrap rounded border border-line bg-white px-2.5 text-base font-medium text-content hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
            >
              {scopeChip.label}
              <XMarkIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ))}
          <FilterChipMenu
            label="Gate"
            value={gateId}
            onChange={(chosenGateId) =>
              listState.setFilter("gateId", chosenGateId)
            }
            options={gateOptions}
            menuAlignment="right"
          />
          <FilterChipMenu
            label="Day"
            value={dateFilter}
            onChange={chooseDate}
            options={dateOptions}
            icon={CalendarIcon}
            menuAlignment="right"
          />
          {isPickingDay ? (
            <input
              type="date"
              aria-label="Pick a day"
              autoFocus
              max={today}
              defaultValue={chosenDay}
              onChange={(event) => {
                if (DAY_PATTERN.test(event.target.value)) {
                  chooseDate(
                    event.target.value === today ? TODAY : event.target.value,
                  );
                }
              }}
              className="h-chip rounded border border-line bg-white px-2 text-base text-content focus:border-primary-500 focus:outline-none focus:ring-[3px] focus:ring-primary-100"
            />
          ) : null}
        </ListToolbar>

        {isReconnecting ? (
          <p role="status" className="px-5 pb-3 text-sm text-content-muted">
            Reconnecting…
          </p>
        ) : null}
        <NewEntriesPill
          newEntryCount={isLiveView ? 0 : newEntryCount}
          onShow={showNewEntries}
        />

        {error && !isNotServed ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the gate log."
            }
            onRetry={() => void refreshLog()}
            traceId={error.traceId}
          />
        ) : shownLog === undefined ? (
          <TableSkeleton
            columns={GATE_LOG_COLUMN_HEADINGS}
            rows={8}
            label="Loading the gate log"
          />
        ) : shownLog.items.length === 0 ? (
          hasNarrowing || tab !== "ALL" ? (
            <EmptyState
              title="No entries match"
              description="No entry on this day matches the tab, search and filters."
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
          ) : isToday ? (
            <EmptyState
              title="No entries yet today"
              description="They appear here as guards check people in."
            />
          ) : (
            <EmptyState
              title={
                isRange
                  ? "No entries in the last 7 days"
                  : "No entries on this day"
              }
            />
          )
        ) : (
          <>
            <div
              aria-busy={gateActivityRequest.isLoading}
              className={
                gateActivityRequest.isLoading
                  ? "relative opacity-60"
                  : undefined
              }
            >
              <RefetchHairline isActive={gateActivityRequest.isLoading} />
              <GateLogTable
                gateActivityRows={shownLog.items}
                selectedVisitId={visitOverlay.value}
                onOpenVisit={(visitId) => visitOverlay.open(visitId)}
              />
            </div>
            <TableFooter>
              <Pagination
                page={shownLog.page}
                pageSize={shownLog.size || GATE_ACTIVITY_PAGE_SIZE}
                totalRows={shownLog.total}
                onPageChange={listState.setPage}
                rowsLabel={rowsLabel}
              />
            </TableFooter>
          </>
        )}
      </Card>

      <VisitDrawer visitId={visitOverlay.value} onClose={visitOverlay.close} />
    </div>
  );
};

export default GateActivity;
