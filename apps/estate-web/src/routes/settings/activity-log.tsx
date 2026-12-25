/** 206 · Settings — Activity log (WebAuditLog.dc.html) */
import {
  ArrowDownTrayIcon,
  CalendarDaysIcon,
} from "@heroicons/react/24/outline";
import { useMemo } from "react";
import { AUDIT_LOG_PAGE_SIZE, getAuditLogApi } from "@/api/audit";
import type { AuditArea } from "@/api/interfaces/audit";
import { getTeamApi } from "@/api/team";
import { useExportJob } from "@/components/hooks/use-export-job";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useListState } from "@/components/hooks/use-list-state";
import ActivityLogTable, {
  ACTIVITY_LOG_COLUMN_HEADINGS,
} from "@/components/settings/activity-log-table";
import SettingsActions from "@/components/settings/settings-actions";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  FilterChipMenu,
  type FilterChipOption,
} from "@/components/ui/filter-chip-menu";
import Input from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import {
  AUDIT_AREA_LABELS,
  AUDIT_PERIODS,
  AUDIT_PERIOD_OPTIONS,
  CUSTOM_AUDIT_PERIOD,
  DEFAULT_AUDIT_PERIOD,
  auditDayOf,
  earliestAuditDay,
  periodStartDay,
} from "@/utils/functions/audit";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { lagosDayKey } from "@/utils/functions/format";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["audit"];

const EVERYONE = "";
const ALL_AREAS = "";
const AUDIT_AREAS = Object.keys(AUDIT_AREA_LABELS) as AuditArea[];

const AREA_OPTIONS: FilterChipOption<AuditArea | "">[] = [
  { value: ALL_AREAS, label: "All areas" },
  ...AUDIT_AREAS.map((auditArea) => ({
    value: auditArea,
    label: AUDIT_AREA_LABELS[auditArea],
  })),
];

const LIST_DEFAULTS = {
  actorId: EVERYONE,
  area: ALL_AREAS as AuditArea | "",
  period: DEFAULT_AUDIT_PERIOD,
  /** The custom range's two days, `YYYY-MM-DD`; used with `period=CUSTOM`. */
  from: "",
  to: "",
};

/**
 * What the console team did, newest first, kept for two years. Estate
 * managers only: the route guard and the platform both refuse the other
 * roles. Search, person, area and period narrow the log on the platform
 * and live in the address bar, so a filtered log can be linked and
 * reloaded; "Export" asks for a CSV of the log as it is filtered.
 */
const SettingsActivityLog = () => {
  const exportJob = useExportJob();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { area: [ALL_AREAS, ...AUDIT_AREAS], period: AUDIT_PERIODS },
  });
  const { actorId, area, period } = listState.filters;
  const isCustomRange = period === CUSTOM_AUDIT_PERIOD;
  const today = lagosDayKey(new Date());
  const earliestDay = earliestAuditDay();

  // A custom range is applied once both of its days are chosen and in order.
  const customFrom = auditDayOf(listState.filters.from);
  const customTo = auditDayOf(listState.filters.to);
  const isRangeBackwards =
    customFrom !== "" && customTo !== "" && customFrom > customTo;
  const isRangeReady =
    customFrom !== "" && customTo !== "" && !isRangeBackwards;
  const fromDay = isCustomRange
    ? isRangeReady
      ? customFrom
      : periodStartDay(DEFAULT_AUDIT_PERIOD)
    : periodStartDay(period);
  const toDay = isCustomRange && isRangeReady ? customTo : "";

  const auditLogRequest = useFetcher(
    getAuditLogApi,
    {
      search: listState.search,
      actorId,
      area,
      from: fromDay,
      to: toDay,
      page: listState.page,
    },
    [],
    { cacheKey: "audit", tags: LIST_CACHE_TAGS },
  );
  const teamRequest = useFetcher(getTeamApi, {});

  const personOptions = useMemo(
    (): FilterChipOption<string>[] => [
      { value: EVERYONE, label: "Everyone" },
      ...(teamRequest.response ?? [])
        .filter((teamMember) => Boolean(teamMember.userId))
        .map((teamMember) => ({
          value: teamMember.userId ?? "",
          label: teamMember.name,
        })),
    ],
    [teamRequest.response],
  );

  const { error } = auditLogRequest;
  // The platform does not serve the log yet: an empty log, not a failure.
  const isNotServed = error?.status === 404;
  // After a failed request the rows on screen belong to an earlier one.
  const auditLog = error ? undefined : auditLogRequest.response;
  const hasNoRows = isNotServed || auditLog?.items.length === 0;

  function exportLog() {
    void exportJob.start({
      kind: "AUDIT_LOG",
      format: "CSV",
      params: {
        from: fromDay,
        ...(toDay ? { to: toDay } : {}),
        ...(actorId ? { actorId } : {}),
        ...(area ? { area } : {}),
        ...(listState.search ? { q: listState.search } : {}),
      },
    });
  }

  return (
    <>
      <SettingsActions>
        <Button
          variant="outline"
          dimension="md"
          isLoading={exportJob.isExporting}
          onClick={exportLog}
          leftSlot={() => (
            <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
          )}
        >
          Export
        </Button>
      </SettingsActions>

      <Card isPadded={false}>
        <div className="flex flex-wrap items-center gap-2 px-5 pb-4 pt-4">
          <SearchField
            id="activity-log-search"
            placeholder="Search the log"
            value={listState.searchText}
            onChange={listState.setSearchText}
          />
          <FilterChipMenu
            label="Person"
            value={actorId}
            onChange={(chosenActorId) =>
              listState.setFilter("actorId", chosenActorId)
            }
            options={personOptions}
          />
          <FilterChipMenu
            label="Area"
            value={area}
            onChange={(chosenArea) => listState.setFilter("area", chosenArea)}
            options={AREA_OPTIONS}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {isCustomRange ? (
              // Not designed: the two days of "Custom range" (estate PRD 6.13).
              <>
                <Input
                  id="activity-log-from"
                  type="date"
                  dimension="sm"
                  className="w-36"
                  aria-label="From"
                  variant={isRangeBackwards ? "danger" : "primary"}
                  min={earliestDay}
                  max={customTo || today}
                  value={customFrom}
                  onChange={(event) =>
                    listState.setFilter("from", event.target.value)
                  }
                />
                <span className="text-content-muted" aria-hidden="true">
                  –
                </span>
                <Input
                  id="activity-log-to"
                  type="date"
                  dimension="sm"
                  className="w-36"
                  aria-label="To"
                  variant={isRangeBackwards ? "danger" : "primary"}
                  min={customFrom || earliestDay}
                  max={today}
                  value={customTo}
                  onChange={(event) =>
                    listState.setFilter("to", event.target.value)
                  }
                />
              </>
            ) : null}
            <FilterChipMenu
              label="Period"
              value={period}
              onChange={(chosenPeriod) =>
                listState.setFilter("period", chosenPeriod)
              }
              options={AUDIT_PERIOD_OPTIONS}
              icon={CalendarDaysIcon}
              menuAlignment="right"
            />
          </div>
        </div>

        {isCustomRange && !isRangeReady ? (
          <p
            role={isRangeBackwards ? "alert" : "status"}
            className="px-5 pb-3 text-sm text-content-secondary"
          >
            {isRangeBackwards
              ? "The first day is after the last day. Showing the last 30 days."
              : "Choose both days. Showing the last 30 days until then."}
          </p>
        ) : null}

        {error && !isNotServed ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the activity log."
            }
            onRetry={() => void auditLogRequest.makeRequest()}
            traceId={error.traceId}
          />
        ) : hasNoRows ? (
          <EmptyState
            title={
              listState.isFiltered ? "Nothing matches" : "Nothing here yet"
            }
            description={
              listState.isFiltered
                ? "No action in the log matches the search and filters."
                : "What your team does on the console in the last 30 days shows here."
            }
            action={
              listState.isFiltered ? (
                <Button
                  variant="outline"
                  dimension="md"
                  onClick={listState.clearFilters}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : auditLog === undefined ? (
          <TableSkeleton
            columns={ACTIVITY_LOG_COLUMN_HEADINGS}
            rows={7}
            label="Loading the activity log"
          />
        ) : (
          <>
            <div
              aria-busy={auditLogRequest.isLoading}
              className={
                auditLogRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={auditLogRequest.isLoading} />
              <ActivityLogTable auditRows={auditLog.items} />
            </div>
            <TableFooter>
              <Pagination
                page={auditLog.page}
                pageSize={auditLog.size || AUDIT_LOG_PAGE_SIZE}
                totalRows={auditLog.total}
                onPageChange={listState.setPage}
                rowsLabel={`${auditLog.total === 1 ? "action" : "actions"} · kept for ${auditLog.retention}`}
              />
            </TableFooter>
          </>
        )}
      </Card>
    </>
  );
};

export default SettingsActivityLog;
