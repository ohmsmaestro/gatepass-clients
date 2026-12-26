// 40 · Payment history (History.dc.html)
import { formatNaira, formatNairaCompact } from "@gatepass/core";
import {
  AppText,
  Button,
  ChipGroup,
  EmptyState,
  ErrorState,
  HeroCard,
  Icon,
  LargeTitleHeader,
  ListCard,
  ListRow,
  MiniBarChart,
  MoneyText,
  Screen,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { accentColors } from "@gatepass/tokens";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { usePendingPayment } from "../../../state/moneyState";
import { OffAppPaymentBanner } from "../../disputes";
import type {
  PaymentHistoryItem,
  PaymentHistoryPage,
} from "../api/paymentsApi";
import { ExportStatementSheet } from "../components/ExportStatementSheet";
import { PendingPaymentBanner } from "../components/PendingPaymentBanner";
import { SavedRecordsList } from "../components/SavedRecordsList";
import { usePaymentHistory } from "../hooks/usePaymentHistory";
import {
  HISTORY_FILTERS,
  type HistoryFilter,
  type HistoryStatusTone,
  type HistoryYearGroup,
  groupByYear,
  historyIconName,
  historyStatusOf,
  historySubtitleOf,
  kindOfFilter,
  kindOfItem,
} from "../model/historyView";

const historyCopy = copy.payments.history;
/** The tab bar covers the bottom inset. */
const TAB_SCREEN_EDGES = ["top", "left", "right"] as const;
const ICON_TILE_EDGE = 40;

/**
 * The Payments tab: the year's summary, every payment and receipt of the
 * home by year, a filter and the statement export. Only the tenant sees
 * all of it; a household member who may buy power sees their electricity
 * purchases, and other members the no-access words.
 */
export function History() {
  const tenantContext = useTenantContext();
  const canSeeMoney = useCan("money.view");
  const canBuyPower = useCan("power.buy");
  const unitLabel = tenantContext?.unitLabel ?? "";

  if (!canSeeMoney && !canBuyPower) {
    return (
      <Screen edges={TAB_SCREEN_EDGES} contentStyle={styles.content}>
        <LargeTitleHeader
          title={historyCopy.title}
          subtitle={historyCopy.subtitle(unitLabel)}
        />
        <ErrorState title={historyCopy.memberNoAccess} />
      </Screen>
    );
  }
  return <HistoryList isOwnerView={canSeeMoney} unitLabel={unitLabel} />;
}

interface HistoryListProps {
  /** The tenant's full view; otherwise the electricity purchases only. */
  isOwnerView: boolean;
  unitLabel: string;
}

function HistoryList({ isOwnerView, unitLabel }: HistoryListProps) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"Payments">();
  const pendingPayment = usePendingPayment();
  const [chosenFilter, setChosenFilter] = useState<HistoryFilter>(
    params?.kind ?? "ALL",
  );
  // "Rent ledger" on the tenancy card opens the tab on the Rent filter.
  const requestedKind = params?.kind;
  useEffect(() => {
    if (requestedKind !== undefined) {
      setChosenFilter(requestedKind);
    }
  }, [requestedKind]);
  const filter: HistoryFilter = isOwnerView ? chosenFilter : "ELECTRICITY";
  const historyQuery = usePaymentHistory(kindOfFilter(filter));
  useEffect(() => {
    analytics.track("history_filtered", { kind: filter });
  }, [filter]);
  const [isExportOpen, setExportOpen] = useState(false);
  const [isPullRefreshing, setPullRefreshing] = useState(false);

  const pages = historyQuery.data?.pages;
  const firstPage: PaymentHistoryPage | null | undefined = pages?.[0];
  const yearGroups = useMemo(
    () => groupByYear((pages ?? []).flatMap((page) => page?.items ?? [])),
    [pages],
  );

  function refresh() {
    setPullRefreshing(true);
    void historyQuery.refetch().finally(() => setPullRefreshing(false));
  }

  function openItem(item: PaymentHistoryItem) {
    const kind = kindOfItem(item, filter);
    if (historyStatusOf(item).isPending && pendingPayment !== null) {
      navigation.navigate(
        pendingPayment.method === "USSD" ? "UssdPending" : "TransferPending",
        { intentId: pendingPayment.intentId },
      );
      return;
    }
    if (kind === "ELECTRICITY") {
      navigation.navigate("PowerPurchase", { reference: item.reference });
      return;
    }
    navigation.navigate("Receipt", { reference: item.reference });
  }

  const header = (
    <LargeTitleHeader
      title={historyCopy.title}
      subtitle={historyCopy.subtitle(unitLabel)}
      rightSlot={
        isOwnerView ? (
          <Button
            variant="secondary"
            dimension="small"
            shape="pill"
            isBlock={false}
            label={historyCopy.export}
            accessibilityLabel={historyCopy.exportLabel}
            leadingIcon={
              <Icon name="download" size={16} color={theme.colors.textPrimary} />
            }
            onPress={() => setExportOpen(true)}
          />
        ) : undefined
      }
    />
  );

  if (pages === undefined) {
    return (
      <Screen edges={TAB_SCREEN_EDGES} contentStyle={styles.content}>
        {header}
        {historyQuery.isError ? (
          <>
            <LoadFailedState
              title={historyCopy.errorTitle}
              error={historyQuery.error}
              onRetryPress={() => void historyQuery.refetch()}
              isRetrying={historyQuery.isFetching}
            />
            <SavedRecordsList areReceiptsShown={isOwnerView} />
          </>
        ) : (
          <SkeletonGroup accessibilityLabel={historyCopy.loadingLabel}>
            <View style={styles.content}>
              <SkeletonHero height={220} />
              <SkeletonListCard rowCount={5} />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const summary = firstPage?.summary;
  const hasNoPayments = yearGroups.length === 0;
  const hasAnyPayment = !hasNoPayments || (summary?.totalKobo ?? 0) > 0;

  return (
    <Screen edges={TAB_SCREEN_EDGES} margin="none" isScrollable={false}>
      <FlatList
        data={yearGroups}
        keyExtractor={(yearGroup) => yearGroup.year}
        contentContainerStyle={[
          styles.content,
          styles.listContent,
          { paddingHorizontal: theme.spacing.screenMargin },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (historyQuery.hasNextPage && !historyQuery.isFetchingNextPage) {
            void historyQuery.fetchNextPage();
          }
        }}
        ListHeaderComponent={
          <View style={styles.content}>
            {header}
            <StaleDataBanner
              error={historyQuery.error}
              dataUpdatedAt={historyQuery.dataUpdatedAt}
              onRetryPress={() => void historyQuery.refetch()}
            />
            {isOwnerView ? (
              <>
                <PendingPaymentBanner />
                <OffAppPaymentBanner />
              </>
            ) : null}
            {isOwnerView && firstPage && hasAnyPayment ? (
              <YearSummary page={firstPage} />
            ) : null}
            {isOwnerView && hasAnyPayment ? (
              <ChipGroup
                accessibilityLabel={historyCopy.filterLabel}
                options={HISTORY_FILTERS.map((value) => ({
                  value,
                  label: historyCopy.filter[value],
                }))}
                value={filter}
                onChangeValue={setChosenFilter}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={
          filter === "ALL" || !isOwnerView ? (
            <EmptyState
              icon="receipt"
              title={historyCopy.emptyTitle}
              body={historyCopy.emptyBody}
            />
          ) : (
            <EmptyState
              variant="inline"
              icon="receipt"
              title={historyCopy.emptyFilter(historyCopy.filter[filter])}
            />
          )
        }
        ListFooterComponent={
          historyQuery.isFetchingNextPage ? (
            <ActivityIndicator
              accessibilityLabel={historyCopy.loadingMore}
              color={theme.colors.accent}
            />
          ) : undefined
        }
        renderItem={({ item: yearGroup }) => (
          <YearSection
            yearGroup={yearGroup}
            filter={filter}
            onItemPress={openItem}
          />
        )}
      />
      <ExportStatementSheet
        isOpen={isExportOpen}
        onClose={() => setExportOpen(false)}
      />
    </Screen>
  );
}

/** The dark card: "Paid in 2026", the on-time pill, the total, the split and twelve monthly bars. */
function YearSummary({ page }: { page: PaymentHistoryPage }) {
  const { summary, onTime } = page;
  const largestKobo = Math.max(0, ...summary.monthlyKobo);
  const busiestMonth =
    largestKobo > 0
      ? historyCopy.monthNames[summary.monthlyKobo.indexOf(largestKobo)]
      : undefined;
  return (
    <HeroCard accessibilityLabel={historyCopy.summaryLabel(summary.year)}>
      <View style={styles.summary}>
        <View style={styles.summaryTitle}>
          <AppText variant="bodySmall" tone="secondary">
            {historyCopy.paidIn(summary.year)}
          </AppText>
          {onTime.of > 0 ? (
            <StatusPill
              tone="lime"
              label={historyCopy.onTime(onTime.count, onTime.of)}
            />
          ) : null}
        </View>
        <MoneyText amountKobo={summary.totalKobo} dimension="hero" />
        <AppText variant="bodySmall" tone="secondary">
          {historyCopy.split(
            formatNairaCompact(summary.byKind.rentKobo),
            formatNairaCompact(summary.byKind.serviceChargeKobo),
            formatNairaCompact(summary.byKind.electricityKobo),
          )}
        </AppText>
        <View style={styles.chart}>
          <MiniBarChart
            values={summary.monthlyKobo}
            axisLabels={historyCopy.chartAxis}
            accessibilityLabel={
              busiestMonth === undefined
                ? historyCopy.chartLabelEmpty
                : historyCopy.chartLabel(busiestMonth)
            }
          />
        </View>
      </View>
    </HeroCard>
  );
}

interface YearSectionProps {
  yearGroup: HistoryYearGroup;
  filter: HistoryFilter;
  onItemPress: (item: PaymentHistoryItem) => void;
}

function YearSection({ yearGroup, filter, onItemPress }: YearSectionProps) {
  return (
    <View style={styles.year}>
      <AppText variant="label" tone="secondary">
        {yearGroup.year}
      </AppText>
      <ListCard accessibilityLabel={historyCopy.listLabel(yearGroup.year)}>
        {yearGroup.items.map((item) => (
          <HistoryRow
            // One payment can settle two charges (rent and the deposit):
            // same reference and time, so the charge tells the rows apart.
            key={`${item.reference}:${item.chargeId ?? ""}:${item.at}`}
            item={item}
            filter={filter}
            onPress={() => onItemPress(item)}
          />
        ))}
      </ListCard>
    </View>
  );
}

interface HistoryRowProps {
  item: PaymentHistoryItem;
  filter: HistoryFilter;
  onPress: () => void;
}

function HistoryRow({ item, filter, onPress }: HistoryRowProps) {
  const theme = useTheme();
  const status = historyStatusOf(item);
  const statusColors: Record<HistoryStatusTone, string> = {
    allow: theme.colors.status.allow.text,
    check: theme.colors.status.check.text,
    deny: theme.colors.status.deny.text,
    refunded: accentColors.blue.text,
    neutral: theme.colors.textSecondary,
  };
  return (
    <ListRow
      leading={
        <View
          style={[
            styles.iconTile,
            {
              borderRadius: theme.radii.field,
              backgroundColor: theme.colors.surfaceAlternate,
            },
          ]}
        >
          <Icon
            name={historyIconName(kindOfItem(item, filter))}
            size={20}
            color={theme.colors.textPrimary}
          />
        </View>
      }
      title={item.label}
      subtitle={historySubtitleOf(item)}
      accessibilityLabel={historyCopy.rowLabel(
        item.label,
        formatNaira(item.amountKobo),
        item.dispute ? `${status.text}, ${historyCopy.reported}` : status.text,
      )}
      trailing={
        <View style={styles.trailing}>
          <MoneyText amountKobo={item.amountKobo} dimension="small" />
          <AppText
            variant="meta"
            weight="semiBold"
            style={{ color: statusColors[status.tone] }}
          >
            {status.text}
          </AppText>
          {item.dispute ? (
            <StatusPill tone="check" label={historyCopy.reported} />
          ) : null}
        </View>
      }
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  // The top padding a scrolling `Screen` gives its content (16), so the
  // title sits where it does on the loading and empty states.
  listContent: { paddingTop: 16, paddingBottom: 32 },
  summary: { gap: 6 },
  summaryTitle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  chart: { marginTop: 10 },
  year: { gap: 8 },
  trailing: { alignItems: "flex-end", gap: 2 },
  iconTile: {
    width: ICON_TILE_EDGE,
    height: ICON_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
