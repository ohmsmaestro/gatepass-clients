/** 192 · Levies & payments (WebLevies.dc.html) */
import {
  BanknotesIcon,
  BuildingLibraryIcon,
  CalendarDaysIcon,
  ClockIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";
import { PlusIcon } from "@heroicons/react/20/solid";
import { plural } from "@gatepass/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  LevyCreateResponse,
  LevyListTab,
  LevySummary,
} from "@/api/interfaces/levies";
import type { LiveFeedEventType } from "@/api/live-feed";
import {
  LEVIES_PAGE_SIZE,
  getLeviesApi,
  getLevySummaryApi,
} from "@/api/levies";
import { useExportJob } from "@/components/hooks/use-export-job";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useListState } from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import PageHeader from "@/components/layout/page-header";
import BillLevyModal from "@/components/levies/bill-levy-modal";
import BillsTable, {
  BILL_COLUMN_HEADINGS,
} from "@/components/levies/bills-table";
import LatestPaymentsCard from "@/components/levies/latest-payments-card";
import LevyBilledModal from "@/components/levies/levy-billed-modal";
import SettlementsModal from "@/components/levies/settlements-modal";
import StatementMenu from "@/components/levies/statement-menu";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Pagination } from "@/components/ui/pagination";
import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";
import {
  StatCard,
  StatCardGrid,
  StatCardSkeletons,
} from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import EstateContext from "@/context/estate-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatAmount, formatAmountCompact } from "@/utils/functions/format";
import { formatUpcomingDay } from "@/utils/functions/levies";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["levies"];

const BILL_MODAL = "bill";
const BILLED_MODAL = "billed";
const SETTLEMENTS_MODAL = "settlements";
const ESTATE_SETTINGS_PATH = "/settings/estate";

const LEVY_TABS: readonly LevyListTab[] = ["ACTIVE", "COMPLETE"];
const LIST_DEFAULTS = { tab: "ACTIVE" as LevyListTab };

const MONEY_EVENTS: readonly LiveFeedEventType[] = [
  "levy.line_paid",
  "levy.complete",
];
/** Events that arrive together are answered by one read. */
const REFRESH_SETTLE_MILLISECONDS = 500;

/** What the cards read as before the platform serves the summary (404). */
const EMPTY_SUMMARY: LevySummary = {
  collectedThisQuarterKobo: 0,
  outstandingKobo: 0,
  outstandingUnits: 0,
  estateAccount: null,
  nextSettlement: null,
  latestPayments: [],
};

/**
 * The estate's money hub: what came in this quarter, what is still owed,
 * the estate account and its next settlement, the bills by tab and the
 * latest payments. Service charge and levies only: rent stays between
 * landlords and tenants and no rent amount is read here. Reminders are
 * automatic, so nothing on this page chases, marks or waives a payment.
 * The tab and page live in the address bar; the modals are states of
 * this page.
 */
const Levies = () => {
  const { streets } = EstateContext.useContainer();
  const [searchParameters] = useSearchParams();
  const modal = useOverlay("modal");
  const exportJob = useExportJob();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: LEVY_TABS },
  });
  const { tab } = listState.filters;
  /** The levy just billed; in memory only, so a reload has none. */
  const [billedLevy, setBilledLevy] = useState<LevyCreateResponse | null>(null);

  const ensureStreets = streets.ensure;
  useEffect(() => ensureStreets(), [ensureStreets]);

  const summaryRequest = useFetcher(getLevySummaryApi, {});
  const leviesRequest = useFetcher(
    getLeviesApi,
    {
      status: tab,
      page: listState.page,
    },
    [],
    { cacheKey: "levies", tags: LIST_CACHE_TAGS },
  );
  /*
   * The list answers the count of its own tab only, so the other tab's
   * count is read with a second request (the contract has no tab counts).
   */
  const otherTab: LevyListTab = tab === "ACTIVE" ? "COMPLETE" : "ACTIVE";
  const otherTabRequest = useFetcher(getLeviesApi, {
    status: otherTab,
    page: 1,
  });

  const summaryError = summaryRequest.error;
  const isSummaryNotServed = summaryError?.status === 404;
  const summary = isSummaryNotServed
    ? EMPTY_SUMMARY
    : summaryError
      ? undefined
      : summaryRequest.response;

  const listError = leviesRequest.error;
  const isListNotServed = listError?.status === 404;
  // After a failed request the rows on screen belong to an earlier one.
  const levyList = listError ? undefined : leviesRequest.response;
  const shownRows = isListNotServed ? [] : levyList?.items;
  const tabTotal = isListNotServed ? 0 : levyList?.total;
  const otherTabTotal = otherTabRequest.error
    ? undefined
    : otherTabRequest.response?.total;
  const hasNoBillsAtAll = tabTotal === 0 && (otherTabTotal ?? 0) === 0;

  function refreshMoney() {
    void summaryRequest.makeRequest();
    void leviesRequest.makeRequest();
    void otherTabRequest.makeRequest();
  }

  const refreshTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);
  useTopic(MONEY_EVENTS, () => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(
      refreshMoney,
      REFRESH_SETTLE_MILLISECONDS,
    );
  });
  useResync(refreshMoney);

  // "Levy billed" without its levy (a reload, a pasted link) has nothing to show.
  const closeModal = modal.close;
  useEffect(() => {
    if (modal.value === BILLED_MODAL && billedLevy === null) {
      closeModal();
    }
  }, [modal.value, billedLevy, closeModal]);

  const tabs = useMemo(
    (): SegmentedTab<LevyListTab>[] => [
      {
        value: "ACTIVE",
        label: "Active",
        count: tab === "ACTIVE" ? tabTotal : otherTabTotal,
      },
      {
        value: "COMPLETE",
        label: "Complete",
        count: tab === "COMPLETE" ? tabTotal : otherTabTotal,
      },
    ],
    [tab, tabTotal, otherTabTotal],
  );

  const estateUnitCount = useMemo(() => {
    const streetList = streets.value;
    if (
      !streetList ||
      streetList.some((street) => street.units === undefined)
    ) {
      return undefined;
    }
    return streetList.reduce(
      (unitCount, street) => unitCount + (street.units ?? 0),
      0,
    );
  }, [streets.value]);

  function showBilledLevy(createdLevy: LevyCreateResponse) {
    setBilledLevy(createdLevy);
    modal.open(BILLED_MODAL);
    refreshMoney();
  }

  function closeBilledLevy() {
    setBilledLevy(null);
    modal.close();
  }

  /** The settlements modal as a link, keeping the tab in the address bar. */
  const settlementsPath = useMemo(() => {
    const linkParameters = new URLSearchParams(searchParameters);
    linkParameters.set("modal", SETTLEMENTS_MODAL);
    return `?${linkParameters.toString()}`;
  }, [searchParameters]);

  const billLevyButton = (
    <Button
      variant="primary"
      dimension="md"
      onClick={() => modal.open(BILL_MODAL)}
      leftSlot={() => <PlusIcon className="h-4 w-4" aria-hidden="true" />}
    >
      Bill a levy
    </Button>
  );

  const estateAccount = summary?.estateAccount;
  const nextSettlement = summary?.nextSettlement;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Levies & payments"
        subtitle="Service charges and levies billed by the estate. Rent stays between landlords and tenants."
        actions={
          <>
            <StatementMenu
              variant="button"
              idPrefix="header"
              isExporting={exportJob.isExporting}
              onExport={(exportRequest) => void exportJob.start(exportRequest)}
            />
            {billLevyButton}
          </>
        }
      />

      {summaryError && !isSummaryNotServed ? (
        <Card isPadded={false}>
          <ErrorState
            message={
              isAccessDeniedError(summaryError)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the collection figures."
            }
            onRetry={() => void summaryRequest.makeRequest()}
            traceId={summaryError.traceId}
          />
        </Card>
      ) : summary === undefined ? (
        <StatCardSkeletons cards={4} label="Loading the collection figures" />
      ) : (
        <StatCardGrid>
          <StatCard
            icon={BanknotesIcon}
            label="Collected this quarter"
            figure={formatAmountCompact(summary.collectedThisQuarterKobo)}
            caption="service charge and levies"
          />
          <StatCard
            icon={ClockIcon}
            label="Outstanding"
            figure={formatAmountCompact(summary.outstandingKobo)}
            caption={`${plural(summary.outstandingUnits, "house")} · reminders automatic`}
          />
          {estateAccount ? (
            <StatCard
              icon={BuildingLibraryIcon}
              label="Estate account"
              figure={formatAmountCompact(estateAccount.settledYtdKobo)}
              caption={`${estateAccount.name} · ${estateAccount.bank} ••• ${estateAccount.last4}`}
              chip={
                <Tooltip text="Paid into your account this year">
                  <button
                    type="button"
                    aria-label="What this figure is"
                    className="rounded-pill text-content-muted hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <InformationCircleIcon
                      className="h-4 w-4"
                      aria-hidden="true"
                    />
                  </button>
                </Tooltip>
              }
            />
          ) : (
            <StatCard
              icon={BuildingLibraryIcon}
              label="Estate account"
              figure="Not set"
              caption="Add your estate account in Settings"
              to={ESTATE_SETTINGS_PATH}
            />
          )}
          <StatCard
            icon={CalendarDaysIcon}
            label="Next settlement"
            figure={
              nextSettlement ? formatUpcomingDay(nextSettlement.on) : "None due"
            }
            caption={
              nextSettlement
                ? `${formatAmount(nextSettlement.amountKobo)} to the estate account`
                : "Nothing is waiting to settle"
            }
            to={settlementsPath}
          />
        </StatCardGrid>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[1.7fr_1fr]">
        <Card isPadded={false}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-4 pt-4">
            <h2 className="text-md font-semibold text-content">Bills</h2>
            <SegmentedTabs
              label="Bills by status"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          </div>

          {listError && !isListNotServed ? (
            <ErrorState
              message={
                isAccessDeniedError(listError)
                  ? NO_PERMISSION_MESSAGE
                  : "We couldn’t load the bills."
              }
              onRetry={() => void leviesRequest.makeRequest()}
              traceId={listError.traceId}
            />
          ) : shownRows === undefined ? (
            <TableSkeleton
              columns={BILL_COLUMN_HEADINGS}
              rows={4}
              label="Loading the bills"
            />
          ) : shownRows.length === 0 ? (
            hasNoBillsAtAll ? (
              <EmptyState
                title="No bills yet"
                description="Bill a levy and residents get it in their app with automatic reminders."
                action={billLevyButton}
              />
            ) : tab === "ACTIVE" ? (
              <EmptyState
                title="Nothing is being collected"
                description="Every bill is fully paid. Bill a levy to start a new one."
              />
            ) : (
              <EmptyState
                title="No complete bills yet"
                description="A bill moves here once every unit has paid."
              />
            )
          ) : (
            <>
              <div
                aria-busy={leviesRequest.isLoading}
                className={
                  leviesRequest.isLoading ? "relative opacity-60" : undefined
                }
              >
                <RefetchHairline isActive={leviesRequest.isLoading} />
                <BillsTable levyRows={shownRows} />
              </div>
              {levyList &&
              levyList.total > (levyList.size || LEVIES_PAGE_SIZE) ? (
                <TableFooter>
                  <Pagination
                    page={levyList.page}
                    pageSize={levyList.size || LEVIES_PAGE_SIZE}
                    totalRows={levyList.total}
                    onPageChange={listState.setPage}
                    rowsLabel="bills"
                  />
                </TableFooter>
              ) : null}
            </>
          )}
        </Card>

        <LatestPaymentsCard
          payments={
            summaryError && !isSummaryNotServed ? [] : summary?.latestPayments
          }
          action={
            <StatementMenu
              variant="link"
              idPrefix="payments"
              isExporting={exportJob.isExporting}
              onExport={(exportRequest) => void exportJob.start(exportRequest)}
            />
          }
        />
      </div>

      <BillLevyModal
        isOpen={modal.value === BILL_MODAL}
        estateUnitCount={estateUnitCount}
        onClose={modal.close}
        onBilled={showBilledLevy}
      />
      <LevyBilledModal
        isOpen={modal.value === BILLED_MODAL}
        billedLevy={billedLevy}
        onClose={closeBilledLevy}
      />
      <SettlementsModal
        isOpen={modal.value === SETTLEMENTS_MODAL}
        onClose={modal.close}
      />
    </div>
  );
};

export default Levies;
