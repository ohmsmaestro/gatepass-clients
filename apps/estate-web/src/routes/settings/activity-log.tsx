/** 206 · Settings — Activity log (WebAuditLog.dc.html) */
import {
  CalendarDaysIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import debounce from "lodash/debounce";
import { useEffect, useMemo, useState } from "react";
import { AUDIT_LOG_PAGE_SIZE, getAuditLogApi } from "@/api/audit";
import type { AuditArea } from "@/api/interfaces/audit";
import { getTeamApi } from "@/api/team";
import { useFetcher } from "@/components/hooks/use-fetcher";
import ActivityLogTable from "@/components/settings/activity-log-table";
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
import { SkeletonRows } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table";
import {
  AUDIT_AREA_LABELS,
  AUDIT_PERIOD_OPTIONS,
  DEFAULT_AUDIT_PERIOD,
  periodStartDay,
} from "@/utils/functions/audit";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";

const SEARCH_DEBOUNCE_MILLISECONDS = 500;
const EVERYONE = "";
const ALL_AREAS = "";

const AREA_OPTIONS: FilterChipOption<AuditArea | "">[] = [
  { value: ALL_AREAS, label: "All areas" },
  ...(Object.keys(AUDIT_AREA_LABELS) as AuditArea[]).map((auditArea) => ({
    value: auditArea,
    label: AUDIT_AREA_LABELS[auditArea],
  })),
];

interface ActivityLogFilter {
  search: string;
  actorId: string;
  area: AuditArea | "";
  periodDays: string;
}

const UNFILTERED: ActivityLogFilter = {
  search: "",
  actorId: EVERYONE,
  area: ALL_AREAS,
  periodDays: DEFAULT_AUDIT_PERIOD,
};

/**
 * What the console team did, newest first, kept for two years. Estate
 * managers only: the route guard and the platform both refuse the other
 * roles. Search, person, area and period narrow the log on the platform;
 * changing any of them goes back to page 1.
 */
const SettingsActivityLog = () => {
  const [searchText, setSearchText] = useState("");
  const [filter, setFilter] = useState<ActivityLogFilter>(UNFILTERED);
  const [page, setPage] = useState(1);

  const auditLogRequest = useFetcher(getAuditLogApi, {
    search: filter.search,
    actorId: filter.actorId,
    area: filter.area,
    from: periodStartDay(filter.periodDays),
    page,
  });
  const teamRequest = useFetcher(getTeamApi, {});

  const applySearch = useMemo(
    () =>
      debounce((search: string) => {
        setFilter((currentFilter) => ({ ...currentFilter, search }));
        setPage(1);
      }, SEARCH_DEBOUNCE_MILLISECONDS),
    [],
  );
  useEffect(() => () => applySearch.cancel(), [applySearch]);

  function changeSearchText(enteredText: string) {
    setSearchText(enteredText);
    applySearch(enteredText);
  }

  function changeFilter(changedFilter: Partial<ActivityLogFilter>) {
    setFilter((currentFilter) => ({ ...currentFilter, ...changedFilter }));
    setPage(1);
  }

  function clearFilters() {
    applySearch.cancel();
    setSearchText("");
    setFilter(UNFILTERED);
    setPage(1);
  }

  const personOptions: FilterChipOption<string>[] = [
    { value: EVERYONE, label: "Everyone" },
    ...(teamRequest.response ?? [])
      .filter((teamMember) => Boolean(teamMember.userId))
      .map((teamMember) => ({
        value: teamMember.userId ?? "",
        label: teamMember.name,
      })),
  ];

  const auditLog = auditLogRequest.response;
  const isFiltered =
    filter.search.trim() !== "" ||
    filter.actorId !== EVERYONE ||
    filter.area !== ALL_AREAS ||
    filter.periodDays !== DEFAULT_AUDIT_PERIOD;

  return (
    <Card isPadded={false}>
      <div className="flex flex-wrap items-center gap-2 px-5 pb-4 pt-4">
        <Input
          id="activity-log-search"
          type="search"
          dimension="sm"
          className="w-60"
          aria-label="Search the log"
          placeholder="Search the log"
          value={searchText}
          onChange={(event) => changeSearchText(event.target.value)}
          leftSlot={() => (
            <MagnifyingGlassIcon className="h-4 w-4" aria-hidden="true" />
          )}
        />
        <FilterChipMenu
          label="Person"
          value={filter.actorId}
          onChange={(actorId) => changeFilter({ actorId })}
          options={personOptions}
        />
        <FilterChipMenu
          label="Area"
          value={filter.area}
          onChange={(area) => changeFilter({ area })}
          options={AREA_OPTIONS}
        />
        <div className="ml-auto">
          <FilterChipMenu
            label="Period"
            value={filter.periodDays}
            onChange={(periodDays) => changeFilter({ periodDays })}
            options={AUDIT_PERIOD_OPTIONS}
            icon={CalendarDaysIcon}
            menuAlignment="right"
          />
        </div>
      </div>

      {auditLog === undefined ? (
        auditLogRequest.error ? (
          <ErrorState
            message={
              isAccessDeniedError(auditLogRequest.error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the activity log."
            }
            onRetry={() => void auditLogRequest.makeRequest()}
          />
        ) : (
          <div className="px-5 pb-5">
            <SkeletonRows rows={7} label="Loading the activity log" />
          </div>
        )
      ) : auditLog.items.length === 0 ? (
        <EmptyState
          title={isFiltered ? "Nothing matches" : "Nothing here yet"}
          description={
            isFiltered
              ? "No action in the log matches the search and filters."
              : "What your team does on the console in the last 30 days shows here."
          }
          action={
            isFiltered ? (
              <Button variant="outline" dimension="md" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div
            aria-busy={auditLogRequest.isLoading}
            className={auditLogRequest.isLoading ? "opacity-60" : undefined}
          >
            <ActivityLogTable auditRows={auditLog.items} />
          </div>
          <TableFooter>
            <Pagination
              page={auditLog.page}
              pageSize={auditLog.size || AUDIT_LOG_PAGE_SIZE}
              totalRows={auditLog.total}
              onPageChange={setPage}
              rowsLabel={`${auditLog.total === 1 ? "action" : "actions"} · kept for ${auditLog.retention}`}
            />
          </TableFooter>
        </>
      )}
    </Card>
  );
};

export default SettingsActivityLog;
