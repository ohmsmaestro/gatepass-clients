/** 181 · Houses & units (WebProperties.dc.html) */
import { ArrowUpTrayIcon, LockClosedIcon } from "@heroicons/react/24/outline";
import { PlusIcon } from "@heroicons/react/20/solid";
import { plural } from "@gatepass/core";
import { useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { Unit, UnitListTab } from "@/api/interfaces/units";
import type { LandlordListStats } from "@/api/interfaces/landlords";
import { getLandlordsApi } from "@/api/landlords";
import { UNITS_PAGE_SIZE, getUnitsApi } from "@/api/units";
import { useCan } from "@/components/hooks/use-can";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import PageHeader from "@/components/layout/page-header";
import AddUnitDrawer from "@/components/units/add-unit-drawer";
import ImportUnitsModal from "@/components/units/import-units-modal";
import UnitStats from "@/components/units/unit-stats";
import UnitsTable, { unitColumnHeadings } from "@/components/units/units-table";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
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
import CacheContext from "@/context/cache-context";
import EstateContext from "@/context/estate-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["units"];

/** The landlords list carries the rent-status share the fourth card needs. */
const RENT_STATUS_CACHE_TAGS: readonly string[] = ["landlords"];
/**
 * The first page of the landlords list as the Landlords page opens it, so
 * both pages share one cache entry. Only its `stats` are used here.
 */
const RENT_STATUS_QUERY = {
  tab: "ALL",
  search: "",
  sort: "-invitedAt",
  page: 1,
} as const;

/**
 * Units whose rent is overdue: the tenancies that are not up to date. The
 * platform sends the share of tenancies up to date and their number,
 * never a rent amount; the count is the remainder, as on 185 · Landlords
 * ("74 of 78 tenancies").
 */
function rentOverdueUnitsOf(landlordStats: LandlordListStats): number {
  const tenanciesUpToDate = Math.round(
    (landlordStats.rentUpToDatePct * landlordStats.tenancies) / 100,
  );
  return Math.max(0, landlordStats.tenancies - tenanciesUpToDate);
}

const ADD_DRAWER = "add";
const IMPORT_MODAL = "import";
/** Companion of `?modal=import`: the import job to restore. */
const IMPORT_JOB_PARAMETER = "job";
const ALL_STREETS = "";
const UNIT_TABS: readonly UnitListTab[] = [
  "ALL",
  "OCCUPIED",
  "VACANT",
  "OWES_SERVICE_CHARGE",
];
const LIST_DEFAULTS = { tab: "ALL" as UnitListTab, streetId: ALL_STREETS };

/**
 * Every unit of the estate with its landlord, tenant, occupancy, service
 * charge and rent **status**. People & units roles; the service-charge tab,
 * card and column are for roles that also hold the Money area. Tab, street,
 * search and page live in the address bar.
 */
const Units = () => {
  const navigate = useNavigate();
  const drawer = useOverlay("drawer");
  const modal = useOverlay("modal");
  const [searchParameters, setSearchParameters] = useSearchParams();
  const canSeeMoney = useCan("MONEY");
  const { streets } = EstateContext.useContainer();
  const { invalidate } = CacheContext.useContainer();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: UNIT_TABS },
  });
  const { tab, streetId } = listState.filters;

  const ensureStreets = streets.ensure;
  useEffect(() => ensureStreets(), [ensureStreets]);

  const unitsRequest = useFetcher(
    getUnitsApi,
    {
      tab,
      streetId,
      search: listState.search,
      noLandlord: false,
      page: listState.page,
    },
    [],
    { cacheKey: "units", tags: LIST_CACHE_TAGS },
  );
  const unitList = unitsRequest.response;
  usePageWithinTotal(listState, unitList);
  const stats = unitList?.stats;

  // "Rent overdue" is a count of units; no rent amount is requested.
  const rentStatusRequest = useFetcher(getLandlordsApi, RENT_STATUS_QUERY, [], {
    cacheKey: "landlords",
    tags: RENT_STATUS_CACHE_TAGS,
  });
  const landlordStats = rentStatusRequest.response?.stats;
  const rentOverdueUnits = landlordStats
    ? rentOverdueUnitsOf(landlordStats)
    : undefined;

  const tabs = useMemo((): SegmentedTab<UnitListTab>[] => {
    const statusTabs: SegmentedTab<UnitListTab>[] = [
      { value: "ALL", label: "All", count: stats?.units },
      { value: "OCCUPIED", label: "Occupied", count: stats?.occupied },
      { value: "VACANT", label: "Vacant", count: stats?.vacant },
    ];
    return canSeeMoney
      ? [
          ...statusTabs,
          {
            value: "OWES_SERVICE_CHARGE",
            label: "Owes service charge",
            count: stats?.owesServiceCharge,
          },
        ]
      : statusTabs;
  }, [stats, canSeeMoney]);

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

  /** Re-reads this list and whatever else shows units (the sidebar count). */
  function refreshUnits() {
    invalidate(...LIST_CACHE_TAGS);
  }

  /** The import's job id stays in the address bar, so a reload restores it. */
  function changeImportJob(jobId: string | null) {
    setSearchParameters(
      (currentParameters) => {
        const nextParameters = new URLSearchParams(currentParameters);
        if (jobId) {
          nextParameters.set(IMPORT_JOB_PARAMETER, jobId);
        } else {
          nextParameters.delete(IMPORT_JOB_PARAMETER);
        }
        return nextParameters;
      },
      { replace: true },
    );
  }

  function unitsSaved(createdUnits: Unit[], shouldInviteLandlord: boolean) {
    const firstUnit = createdUnits[0];
    if (shouldInviteLandlord && firstUnit) {
      const inviteParameters = new URLSearchParams({ modal: "invite" });
      for (const createdUnit of createdUnits) {
        inviteParameters.append("unitId", createdUnit.id);
      }
      navigate(`/landlords?${inviteParameters.toString()}`);
      return;
    }
    drawer.close();
    refreshUnits();
  }

  const streetCount = streets.value?.length;
  const subtitle = stats
    ? [
        streetCount
          ? `${plural(stats.units, "unit")} on ${plural(streetCount, "street")}`
          : plural(stats.units, "unit"),
        "each unit links its landlord and tenant",
      ].join(" · ")
    : "Each unit links its landlord and tenant";

  const importUnitsButton = (
    <Button
      variant="outline"
      dimension="md"
      onClick={() => modal.open(IMPORT_MODAL)}
      leftSlot={() => (
        <ArrowUpTrayIcon className="h-4 w-4" aria-hidden="true" />
      )}
    >
      Import units
    </Button>
  );

  const addUnitButton = (
    <Button
      variant="primary"
      dimension="md"
      onClick={() => drawer.open(ADD_DRAWER)}
      leftSlot={() => <PlusIcon className="h-4 w-4" aria-hidden="true" />}
    >
      Add unit
    </Button>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Houses & units"
        subtitle={subtitle}
        actions={
          <>
            {importUnitsButton}
            {addUnitButton}
          </>
        }
      />

      {stats ? (
        <UnitStats
          stats={stats}
          canSeeMoney={canSeeMoney}
          rentOverdueUnits={rentOverdueUnits}
        />
      ) : unitsRequest.error ? null : (
        <StatCardSkeletons
          cards={canSeeMoney ? 4 : 3}
          label="Loading the unit figures"
        />
      )}

      <Card isPadded={false}>
        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Units by status"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="units-search"
              placeholder="House, landlord or tenant"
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

        {unitList === undefined ? (
          unitsRequest.error ? (
            <ErrorState
              message={
                isAccessDeniedError(unitsRequest.error)
                  ? NO_PERMISSION_MESSAGE
                  : "We couldn’t load the units."
              }
              onRetry={refreshUnits}
              traceId={unitsRequest.error.traceId}
            />
          ) : (
            <TableSkeleton
              columns={unitColumnHeadings(canSeeMoney)}
              label="Loading the units"
            />
          )
        ) : unitList.items.length === 0 ? (
          listState.isFiltered ? (
            <EmptyState
              title="No units match"
              description="No unit matches the search and filters."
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
            <EmptyState
              title="No units yet"
              description="Import a spreadsheet or add one by one."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {importUnitsButton}
                  {addUnitButton}
                </div>
              }
            />
          )
        ) : (
          <>
            <div
              aria-busy={unitsRequest.isLoading}
              className={
                unitsRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={unitsRequest.isLoading} />
              <UnitsTable unitRows={unitList.items} canSeeMoney={canSeeMoney} />
            </div>
            <TableFooter>
              <Pagination
                page={unitList.page}
                pageSize={unitList.size || UNITS_PAGE_SIZE}
                totalRows={unitList.total}
                onPageChange={listState.setPage}
                rowsLabel={unitList.total === 1 ? "unit" : "units"}
              />
            </TableFooter>
          </>
        )}
      </Card>

      <Callout variant="info" icon={LockClosedIcon}>
        Rent is between landlords and tenants. You see whether it’s up to date,
        never the amounts.
      </Callout>

      <AddUnitDrawer
        isOpen={drawer.value === ADD_DRAWER}
        onClose={drawer.close}
        onSaved={unitsSaved}
      />
      <ImportUnitsModal
        isOpen={modal.value === IMPORT_MODAL}
        jobId={searchParameters.get(IMPORT_JOB_PARAMETER)}
        onJobChange={changeImportJob}
        onClose={modal.close}
        onImported={refreshUnits}
      />
    </div>
  );
};

export default Units;
