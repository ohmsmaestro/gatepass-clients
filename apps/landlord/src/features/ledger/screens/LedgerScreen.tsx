// 128 · Ledger (Ledger.dc.html)
import {
  AppText,
  Button,
  ChipGroup,
  EmptyState,
  FloatingActionButton,
  Icon,
  LargeTitleHeader,
  Screen,
  SectionHeading,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { FlashList, type ListRenderItem } from "@shopify/flash-list";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useCan } from "../../../shared/access/can";
import { toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  shareExportedFile,
  useStatementExport,
} from "../../../shared/exports/useStatementExport";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { formatCycleLabel } from "../../portfolio";
import { LedgerEntryRow } from "../components/LedgerEntryRow";
import { LedgerEntrySheet } from "../components/LedgerEntrySheet";
import { LedgerExportSheet } from "../components/LedgerExportSheet";
import { LedgerMonthHeading } from "../components/LedgerMonthHeading";
import { LedgerSummaryCard } from "../components/LedgerSummaryCard";
import { useLedger, useLedgerCycle } from "../hooks/useLedgerQueries";
import { useViewerName } from "../hooks/useViewerName";
import {
  LEDGER_FILTER_OPTIONS,
  type LedgerEntry,
  type LedgerFilter,
  type LedgerListItem,
  buildLedgerListItems,
  collectMonthTotals,
  ledgerStatementDateRange,
  filteredEmptyText,
  ledgerEntryTarget,
} from "../model/ledgerList";
import { analytics } from "../../../shared/analytics/analytics";
import { useTrackWhen } from "../../../shared/analytics/analytics";

/** Clears the floating "Record cash" button under the last row. */
const LIST_BOTTOM_SPACE = 96;

/**
 * Ledger tab: the cycle's summary, filter chips and every entry by month,
 * newest first, loading older months on scroll. A payment row opens its
 * receipt (129), an off-app record still awaiting the tenant opens its
 * waiting card (130), any other row its entry sheet; "Export" offers
 * statements and settlements (135); "Record cash" opens 130. A caretaker
 * who sees the ledger gets it without "Export"; one who does not sees only
 * the entries they recorded, under the heading "Recorded by you"
 * (`recordedByMe=true`).
 */
export function LedgerScreen() {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const showToast = useToast();
  const canSeeMoney = useCan("money.view");
  const canExport = useCan("payout.manage");
  const canRecord = useCan("offapp.record");
  const canRespondToDisputes = useCan("dispute.respond");
  const viewerName = useViewerName();
  const [filter, setFilter] = useState<LedgerFilter>("ALL");
  useTrackWhen(true, () => analytics.track("lnd_ledger_viewed"));
  // A caretaker who records cash but does not see the ledger gets the
  // entries they recorded, without the summary and the filters.
  const showsOwnRecordsOnly = !canSeeMoney && canRecord;
  const ledgerQuery = useLedger(showsOwnRecordsOnly ? "ALL" : filter, {
    isEnabled: canSeeMoney || showsOwnRecordsOnly,
    recordedByMe: showsOwnRecordsOnly,
  });
  const cycleKey = useLedgerCycle({ isEnabled: canSeeMoney });
  const statementExport = useStatementExport();
  const [isExportSheetOpen, setIsExportSheetOpen] = useState(false);
  const [sheetEntry, setSheetEntry] = useState<LedgerEntry | null>(null);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  // The summary card is the whole ledger's, whatever chip is chosen: the
  // platform totals each answer over the entries of its own filter, so the
  // card reads the "All" answer (the same cache entry while "All" shows).
  const allEntriesQuery = useLedger("ALL", { isEnabled: canSeeMoney });

  const cycleLabel = cycleKey === null ? null : formatCycleLabel(cycleKey);
  const ledgerPages = ledgerQuery.data?.pages;
  const summary = canSeeMoney ? allEntriesQuery.data?.pages[0] : undefined;
  // While another filter loads, the summary stays and the rows wait.
  const isFilterLoading = ledgerQuery.isPlaceholderData;
  const listItems = useMemo(
    () =>
      ledgerPages === undefined || isFilterLoading
        ? []
        : buildLedgerListItems(
            ledgerPages.flatMap((ledgerPage) => ledgerPage.entries),
            collectMonthTotals(ledgerPages),
          ),
    [ledgerPages, isFilterLoading],
  );

  const refresh = () => {
    setIsPullRefreshing(true);
    void Promise.all([
      ledgerQuery.refetch(),
      ...(canSeeMoney && filter !== "ALL" ? [allEntriesQuery.refetch()] : []),
    ]).finally(() => setIsPullRefreshing(false));
  };

  const loadOlderEntries = () => {
    if (ledgerQuery.hasNextPage && !ledgerQuery.isFetchingNextPage) {
      void ledgerQuery.fetchNextPage();
    }
  };

  const openEntry = useCallback(
    (entry: LedgerEntry) => {
      const target = ledgerEntryTarget(entry);
      if (target.kind === "receipt") {
        destinations.openReceipt(target.reference);
      } else if (target.kind === "waitingCard" && canRecord) {
        destinations.openRecordPayment({
          offAppPaymentId: target.offAppPaymentId,
          recordedEntry: target.recordedEntry,
        });
      } else {
        setSheetEntry(entry);
      }
    },
    [destinations, canRecord],
  );

  function exportStatement(format: "PDF" | "CSV") {
    statementExport.mutate(
      { kind: "LANDLORD_STATEMENT", ...ledgerStatementDateRange(), format },
      {
        onSuccess(exportResult) {
          setIsExportSheetOpen(false);
          if (exportResult.outcome === "pending") {
            showToast(copy.exports.notifyWhenReady);
            return;
          }
          showToast(copy.exports.ready);
          shareExportedFile(exportResult.url, format).catch(() =>
            showToast(copy.exports.failed),
          );
        },
        onError(thrownValue) {
          setIsExportSheetOpen(false);
          const error = toAppError(thrownValue);
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : error.status === 404 || error.code === "NOT_FOUND"
                ? copy.exports.unavailable
                : copy.exports.failed,
          );
        },
      },
    );
  }

  const renderItem: ListRenderItem<LedgerListItem> = useCallback(
    ({ item: listItem }) =>
      listItem.type === "month" ? (
        <LedgerMonthHeading title={listItem.title} netText={listItem.netText} />
      ) : (
        <LedgerEntryRow
          entry={listItem.entry}
          viewerName={viewerName}
          isFirstInMonth={listItem.isFirstInMonth}
          isLastInMonth={listItem.isLastInMonth}
          onPress={openEntry}
        />
      ),
    [viewerName, openEntry],
  );

  const exportButton =
    canSeeMoney && canExport ? (
      <Button
        label={copy.s128.exportLabel}
        variant="secondary"
        dimension="small"
        shape="pill"
        isBlock={false}
        leadingIcon={
          <Icon
            name="document"
            size={theme.sizes.iconSmall}
            color={theme.colors.textPrimary}
          />
        }
        onPress={() => setIsExportSheetOpen(true)}
      />
    ) : undefined;

  const listHeader = (
    <View style={{ gap: theme.spacing.sectionGap }}>
      <LargeTitleHeader
        title={copy.s128.title}
        subtitle={
          !canSeeMoney
            ? undefined
            : cycleLabel
              ? copy.s128.sharedWithTenantsCycle(cycleLabel)
              : copy.s128.sharedWithTenants
        }
        rightSlot={exportButton}
      />
      {!canSeeMoney ? (
        <SectionHeading title={copy.s128.recordedByYouHeading} />
      ) : null}
      {summary ? (
        <>
          <StaleDataBanner
            error={ledgerQuery.error}
            dataUpdatedAt={ledgerQuery.dataUpdatedAt}
            onRetryPress={refresh}
          />
          <LedgerSummaryCard summary={summary} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={{ marginHorizontal: -theme.spacing.screenMargin }}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.screenMargin,
            }}
          >
            <ChipGroup<LedgerFilter>
              accessibilityLabel={copy.s128.filterLabel}
              options={LEDGER_FILTER_OPTIONS}
              value={filter}
              onChangeValue={(nextFilter) => {
                analytics.track("lnd_ledger_filter_changed", {
                  filter: nextFilter,
                });
                setFilter(nextFilter);
              }}
            />
          </ScrollView>
        </>
      ) : null}
    </View>
  );

  function renderEmptyList() {
    if (!canSeeMoney) {
      // "Recorded by you": the caretaker's own records, or nothing yet.
      if (showsOwnRecordsOnly && ledgerPages === undefined) {
        return ledgerQuery.isError ? (
          <LoadFailedState
            error={ledgerQuery.error}
            onRetryPress={refresh}
            isRetrying={ledgerQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.s128.loading}>
            <SkeletonListCard rowCount={3} />
          </SkeletonGroup>
        );
      }
      return (
        <EmptyState
          icon="receipt"
          title={copy.s128.emptyTitle}
          body={copy.s128.emptyBody}
        />
      );
    }
    if (summary === undefined) {
      return allEntriesQuery.isError ? (
        <LoadFailedState
          error={allEntriesQuery.error}
          onRetryPress={refresh}
          isRetrying={allEntriesQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.s128.loading}>
          <SkeletonBlock height={190} shape="hero" />
          <SkeletonBlock height={40} shape="card" />
          <SkeletonListCard rowCount={3} />
          <SkeletonListCard rowCount={2} />
        </SkeletonGroup>
      );
    }
    if (ledgerPages === undefined && ledgerQuery.isError) {
      // The chosen filter could not be read; the summary above stays.
      return (
        <LoadFailedState
          error={ledgerQuery.error}
          onRetryPress={refresh}
          isRetrying={ledgerQuery.isFetching}
        />
      );
    }
    if (isFilterLoading || ledgerPages === undefined) {
      // Placeholder data is only kept while the new filter is loading.
      return (
        <SkeletonGroup accessibilityLabel={copy.s128.loading}>
          <SkeletonListCard rowCount={3} />
        </SkeletonGroup>
      );
    }
    return filter === "ALL" ? (
      <EmptyState
        icon="receipt"
        title={copy.s128.emptyTitle}
        body={copy.s128.emptyBody}
      />
    ) : (
      <EmptyState
        variant="inline"
        title={filteredEmptyText(filter, cycleLabel)}
      />
    );
  }

  return (
    <Screen isScrollable={false} margin="none" edges={["top", "left", "right"]}>
      <FlashList
        data={listItems}
        renderItem={renderItem}
        keyExtractor={(listItem) => listItem.key}
        getItemType={(listItem) => listItem.type}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.emptyList}>{renderEmptyList()}</View>
        }
        ListFooterComponent={
          ledgerQuery.isFetchingNextPage ? (
            <View
              accessible
              accessibilityLabel={copy.s128.loadingMore}
              style={styles.loadingMore}
            >
              <ActivityIndicator color={theme.colors.accent} />
              <AppText variant="meta" tone="secondary">
                {copy.s128.loadingMore}
              </AppText>
            </View>
          ) : null
        }
        onEndReached={loadOlderEntries}
        onEndReachedThreshold={0.6}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.screenMargin,
          paddingTop: 12,
          paddingBottom: canRecord ? LIST_BOTTOM_SPACE : 24,
        }}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
            colors={[theme.colors.accent]}
          />
        }
      />
      {canRecord ? (
        <FloatingActionButton
          label={copy.s128.recordCash}
          onPress={() => destinations.openRecordPayment()}
        />
      ) : null}
      <LedgerExportSheet
        isOpen={isExportSheetOpen}
        onClose={() => setIsExportSheetOpen(false)}
        isPreparing={statementExport.isPending}
        onStatementPress={exportStatement}
        onSettlementsPress={() => {
          setIsExportSheetOpen(false);
          destinations.openSettlements();
        }}
      />
      <LedgerEntrySheet
        entry={sheetEntry}
        viewerName={viewerName}
        onClose={() => setSheetEntry(null)}
        onDisputePress={
          canRespondToDisputes
            ? (disputeId) => {
                setSheetEntry(null);
                destinations.openDispute(disputeId);
              }
            : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  emptyList: { paddingTop: 16 },
  loadingMore: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
  },
});
