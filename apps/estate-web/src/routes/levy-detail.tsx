/** 193 · Q1 2027 — levy detail (WebLevyDetail.dc.html) */
import {
  ArrowDownTrayIcon,
  BanknotesIcon,
  BellIcon,
  CalendarDaysIcon,
  CalendarIcon,
  ClockIcon,
} from "@heroicons/react/24/outline";
import { plural } from "@gatepass/core";
import { useEffect, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import type { LevyLineTab } from "@/api/interfaces/levies";
import type { LiveFeedEventType } from "@/api/live-feed";
import { LEVIES_PAGE_SIZE, getLevyApi, getLevyLinesApi } from "@/api/levies";
import { useExportJob } from "@/components/hooks/use-export-job";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useListState } from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRecordCrumb } from "@/components/hooks/use-record-crumb";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import PageHeader from "@/components/layout/page-header";
import ChangeDueDateModal from "@/components/levies/change-due-date-modal";
import LevyLinesTable, {
  LEVY_LINE_COLUMN_HEADINGS,
} from "@/components/levies/levy-lines-table";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterChipMenu } from "@/components/ui/filter-chip-menu";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SearchField } from "@/components/ui/search-field";
import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";
import {
  StatCard,
  StatCardGrid,
  StatCardSkeletons,
} from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import EstateContext from "@/context/estate-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatAmount, formatAmountCompact } from "@/utils/functions/format";
import {
  daysLeftText,
  formatDayKeyShort,
  isLevyOverdue,
  levyStatusBadge,
  lowerCaseFirst,
  percentPaid,
} from "@/utils/functions/levies";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

const DUE_DATE_MODAL = "due-date";
const LEVIES_PATH = "/levies";
const ALL_STREETS = "";
const LINE_TABS: readonly LevyLineTab[] = ["ALL", "OWES", "PAID"];
const LIST_DEFAULTS = { tab: "ALL" as LevyLineTab, streetId: ALL_STREETS };

const LEVY_EVENTS: readonly LiveFeedEventType[] = [
  "levy.line_paid",
  "levy.complete",
];
/** Events that arrive together are answered by one read. */
const REFRESH_SETTLE_MILLISECONDS = 500;

/**
 * One bill: how much of it is collected, when it is due, when the next
 * automatic reminder goes, and the line of every billed unit by tab,
 * street and search. The only thing that can be changed is the due date;
 * there is no way to remind, mark paid or waive a line. Tab, street,
 * search and page live in the address bar.
 */
const LevyDetail = () => {
  const { levyId = "" } = useParams();
  const modal = useOverlay("modal");
  const exportJob = useExportJob();
  const { streets } = EstateContext.useContainer();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: LINE_TABS },
  });
  const { tab, streetId } = listState.filters;

  const ensureStreets = streets.ensure;
  useEffect(() => ensureStreets(), [ensureStreets]);

  const levyRequest = useFetcher(getLevyApi, { levyId }, ["levyId"]);
  const levyDetail = levyRequest.response;
  const levy = levyDetail?.levy;
  useRecordCrumb("Levies & payments", LEVIES_PATH, levy?.name);

  const linesRequest = useFetcher(
    getLevyLinesApi,
    { levyId, tab, streetId, search: listState.search, page: listState.page },
    ["levyId"],
  );
  const linesError = linesRequest.error;
  // After a failed request the rows on screen belong to an earlier one.
  const lineList = linesError ? undefined : linesRequest.response;
  const hasSearchOrStreet = listState.search !== "" || streetId !== ALL_STREETS;

  function refreshLevy() {
    void levyRequest.makeRequest();
    void linesRequest.makeRequest();
  }

  const refreshTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);
  useTopic(LEVY_EVENTS, () => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(
      refreshLevy,
      REFRESH_SETTLE_MILLISECONDS,
    );
  });
  useResync(refreshLevy);

  // The tab counts come with the lines, or with the bill before they load.
  const lineCounts = lineList?.counts ?? levyDetail?.lineCounts;
  const tabs = useMemo(
    (): SegmentedTab<LevyLineTab>[] => [
      { value: "ALL", label: "All", count: lineCounts?.all },
      { value: "OWES", label: "Owes", count: lineCounts?.owes },
      { value: "PAID", label: "Paid", count: lineCounts?.paid },
    ],
    [lineCounts?.all, lineCounts?.owes, lineCounts?.paid],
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

  if (!levyDetail || !levy) {
    const { error } = levyRequest;
    return (
      <div className="space-y-5">
        <PageHeader title="Levy" backTo={LEVIES_PATH} />
        {error ? (
          <Card isPadded={false}>
            {error.status === 404 ? (
              <EmptyState
                title="This bill isn’t on the list"
                description="It may have been cancelled, or the link is wrong."
                action={
                  <ButtonLink to={LEVIES_PATH} variant="outline" dimension="md">
                    Back to Levies & payments
                  </ButtonLink>
                }
              />
            ) : (
              <ErrorState
                message={
                  isAccessDeniedError(error)
                    ? NO_PERMISSION_MESSAGE
                    : "We couldn’t load this bill."
                }
                onRetry={() => void levyRequest.makeRequest()}
                traceId={error.traceId}
              />
            )}
          </Card>
        ) : (
          <StatCardSkeletons cards={4} label="Loading the bill" />
        )}
      </div>
    );
  }

  const { stats } = levyDetail;
  const status = levyStatusBadge(levy.status);
  const isCollecting = levy.status === "COLLECTING";
  const owingUnits = levy.unitsBilled - levy.unitsPaid;
  const collectedPercent = percentPaid(levy.unitsPaid, levy.unitsBilled);
  const isOverdue = isLevyOverdue(levy);

  function exportLines() {
    void exportJob.start({
      kind: "LEVY_LINES",
      format: "XLSX",
      params: {
        levyId,
        tab,
        ...(streetId ? { streetId } : {}),
        ...(listState.search ? { q: listState.search } : {}),
      },
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={levy.name}
        backTo={LEVIES_PATH}
        badge={
          <StatusBadge
            status={levy.status}
            tone={status.tone}
            label={status.label}
            hasDot={status.hasDot}
          />
        }
        subtitle={`${formatAmount(levy.amountPerUnitKobo)} per unit · billed ${formatDayKeyShort(levy.billedOn)} to ${lowerCaseFirst(levy.scopeLabel)} · due ${formatDayKeyShort(levy.dueOn)}`}
        actions={
          <>
            <Button
              variant="outline"
              dimension="md"
              isLoading={exportJob.isExporting}
              onClick={exportLines}
              leftSlot={() => (
                <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Export
            </Button>
            <Button
              variant="outline"
              dimension="md"
              disabled={!isCollecting}
              title={isCollecting ? undefined : "This bill is complete."}
              onClick={() => modal.open(DUE_DATE_MODAL)}
              leftSlot={() => (
                <CalendarIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Change due date
            </Button>
          </>
        }
      />

      <StatCardGrid>
        <StatCard
          icon={BanknotesIcon}
          label="Collected"
          figure={formatAmountCompact(stats.collectedKobo)}
          caption={`${levy.unitsPaid} of ${plural(levy.unitsBilled, "unit")}`}
        />
        <StatCard
          icon={ClockIcon}
          label="Outstanding"
          figure={formatAmountCompact(stats.outstandingKobo)}
          caption={plural(owingUnits, "unit")}
        />
        <StatCard
          icon={CalendarDaysIcon}
          label="Due"
          figure={formatDayKeyShort(levy.dueOn)}
          caption={isCollecting ? daysLeftText(stats.daysLeft) : "fully paid"}
          chip={
            isOverdue ? (
              <span className="text-sm font-semibold text-danger-fg">
                Overdue
              </span>
            ) : undefined
          }
        />
        <StatCard
          icon={BellIcon}
          label="Next reminder"
          figure={
            stats.nextReminderOn ? formatDayKeyShort(stats.nextReminderOn) : "—"
          }
          caption={
            stats.nextReminderOn
              ? "automatic · SMS and app"
              : "no reminders left to send"
          }
        />
      </StatCardGrid>

      <Card isPadded={false}>
        <div className="px-5 pt-5">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-md font-semibold text-content">
              {collectedPercent}% collected
            </h2>
            <p className="font-figure text-base tabular-nums text-content-secondary">
              {formatAmountCompact(stats.collectedKobo)} of{" "}
              {formatAmountCompact(levy.totalKobo)}
            </p>
          </div>
          <ProgressBar
            percent={collectedPercent}
            label={`${levy.name}: ${levy.unitsPaid} of ${levy.unitsBilled} units paid`}
            className="mt-3 !h-2.5"
          />
        </div>

        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Units by payment"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="levy-lines-search"
              placeholder="House or name"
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

        {linesError?.status === 404 ? (
          <EmptyState
            title="The unit lines aren’t available yet"
            description="The figures above are up to date."
          />
        ) : linesError ? (
          <ErrorState
            message={
              isAccessDeniedError(linesError)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the units."
            }
            onRetry={() => void linesRequest.makeRequest()}
            traceId={linesError.traceId}
          />
        ) : lineList === undefined ? (
          <TableSkeleton
            columns={LEVY_LINE_COLUMN_HEADINGS}
            rows={6}
            label="Loading the units"
          />
        ) : lineList.items.length === 0 ? (
          hasSearchOrStreet ? (
            <EmptyState
              title="No units match"
              description="No unit on this tab matches the search and street."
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
          ) : tab === "OWES" ? (
            <EmptyState
              title="No one owes"
              description="Every unit has paid this bill."
            />
          ) : (
            <EmptyState
              title={tab === "PAID" ? "No payments yet" : "No units billed"}
              description={
                tab === "PAID"
                  ? "Units appear here as they pay."
                  : "This bill has no unit lines."
              }
            />
          )
        ) : (
          <>
            <div
              aria-busy={linesRequest.isLoading}
              className={
                linesRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={linesRequest.isLoading} />
              <LevyLinesTable levyLines={lineList.items} />
            </div>
            <TableFooter>
              <Pagination
                page={lineList.page}
                pageSize={lineList.size || LEVIES_PAGE_SIZE}
                totalRows={lineList.total}
                onPageChange={listState.setPage}
                rowsLabel={lineList.total === 1 ? "unit" : "units"}
              />
            </TableFooter>
          </>
        )}
      </Card>

      <ChangeDueDateModal
        isOpen={modal.value === DUE_DATE_MODAL}
        levy={levy}
        onClose={modal.close}
        onChanged={refreshLevy}
      />
    </div>
  );
};

export default LevyDetail;
