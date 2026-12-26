// 28 · Visit log (VisitLog.dc.html)
import {
  AppText,
  ChipGroup,
  EmptyState,
  Footnote,
  HeaderBar,
  Icon,
  IconButton,
  ListCard,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  StatStrip,
  useTheme,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { serverNow } from "../../../lib/serverClock";
import { VisitRow } from "../components/VisitRow";
import { useVisitExport, useVisits } from "../hooks/useVisits";
import {
  type VisitFilter,
  VISIT_FILTERS,
  VISIT_LOG_EXPORT_ENABLED,
  VISIT_LOG_EXPORT_FORMAT,
  groupVisitsByDay,
  visitMatchesFilter,
} from "../model/visitLogView";

const LOAD_MORE_DISTANCE = 480;
const MINIMUM_ROWS_BEFORE_SCROLL = 10;

const FILTER_OPTIONS = VISIT_FILTERS.map((filter) => ({
  value: filter,
  label: copy.gate.visitLog.filters[filter],
}));

/**
 * Everyone who came to the home's gate: the week's totals, filter chips
 * and the visits grouped by day, loading further back as the list is
 * scrolled. Rows only inform; the owner can download the log once exports
 * are switched on.
 */
export function VisitLog() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const tenantContext = useTenantContext();
  const [filter, setFilter] = useState<VisitFilter>("ALL");
  const [isPullRefreshing, setPullRefreshing] = useState(false);
  const visitsQuery = useVisits(filter);
  const visitExport = useVisitExport();
  useEffect(() => {
    if (filter !== "ALL") {
      analytics.track("visit_log_filtered", { category: filter });
    }
  }, [filter]);
  const logCopy = copy.gate.visitLog;

  const canDownload =
    VISIT_LOG_EXPORT_ENABLED && tenantContext?.role === "OWNER";

  // "Guest" is narrowed on the phone, so a page may add few rows: keep
  // reading until a screenful shows or the log ends.
  const {
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = visitsQuery;
  const shownCount =
    visitsQuery.data?.pages
      .flatMap((page) => page.items)
      .filter((visit) => visitMatchesFilter(visit, filter)).length ?? 0;
  useEffect(() => {
    if (
      shownCount < MINIMUM_ROWS_BEFORE_SCROLL &&
      hasNextPage &&
      !isFetchingNextPage &&
      !isFetchNextPageError
    ) {
      void fetchNextPage();
    }
  }, [
    shownCount,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  ]);

  const header = (
    <HeaderBar
      title={logCopy.title}
      onBackPress={() => navigation.goBack()}
      rightSlot={
        canDownload ? (
          <IconButton
            icon="download"
            accessibilityLabel={logCopy.downloadLabel}
            disabled={visitExport.isPreparing}
            onPress={() => visitExport.startExport(VISIT_LOG_EXPORT_FORMAT)}
          />
        ) : undefined
      }
    />
  );

  if (visitsQuery.data === undefined && visitsQuery.isError) {
    return (
      <Screen>
        {header}
        <LoadFailedState
          title={logCopy.errorTitle}
          error={visitsQuery.error}
          onRetryPress={() => void visitsQuery.refetch()}
          isRetrying={visitsQuery.isFetching}
        />
      </Screen>
    );
  }

  function refresh() {
    setPullRefreshing(true);
    void visitsQuery.refetch().finally(() => setPullRefreshing(false));
  }

  function loadMoreNearEnd(
    scrollEvent: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    const { contentOffset, contentSize, layoutMeasurement } =
      scrollEvent.nativeEvent;
    const distanceToEnd =
      contentSize.height - contentOffset.y - layoutMeasurement.height;
    if (
      distanceToEnd < LOAD_MORE_DISTANCE &&
      visitsQuery.hasNextPage &&
      !visitsQuery.isFetchingNextPage &&
      !visitsQuery.isFetchNextPageError
    ) {
      void visitsQuery.fetchNextPage();
    }
  }

  const pages = visitsQuery.data?.pages;
  const stats = pages?.[0]?.stats;
  const visits =
    pages
      ?.flatMap((page) => page.items)
      .filter((visit) => visitMatchesFilter(visit, filter)) ?? [];
  const dayGroups = groupVisitsByDay(visits, serverNow());
  const isLoaded = pages !== undefined;
  const isEmpty = isLoaded && visits.length === 0 && !visitsQuery.hasNextPage;
  // Nothing at all, on "All": the first-use empty state without tiles or chips.
  const hasNoVisitsAtAll = isEmpty && filter === "ALL";

  return (
    <Screen margin="none" isScrollable={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.screenMargin,
          // The same 16 pt above the header as on the scrolling screens.
          paddingTop: 16,
        }}
      >
        {header}
      </View>
      <ScrollView
        onScroll={loadMoreNearEnd}
        scrollEventThrottle={100}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: theme.spacing.screenMargin },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        <StaleDataBanner
          error={visitsQuery.data ? visitsQuery.error : null}
          dataUpdatedAt={visitsQuery.dataUpdatedAt}
          onRetryPress={refresh}
        />
        {hasNoVisitsAtAll ? (
          <EmptyState
            icon="clock"
            title={logCopy.emptyTitle}
            body={logCopy.emptyBody(tenantContext?.unitLabel ?? "")}
          />
        ) : (
          <>
            {stats ? (
              <StatStrip
                accessibilityLabel={logCopy.tilesLabel}
                cells={[
                  {
                    key: "thisWeek",
                    label: logCopy.thisWeek,
                    value: String(stats.thisWeek),
                  },
                  {
                    key: "onSiteNow",
                    label: logCopy.onSiteNow,
                    value: String(stats.onSiteNow),
                    hasLiveDot: stats.onSiteNow > 0,
                  },
                  {
                    key: "denied",
                    label: logCopy.denied,
                    value: String(stats.deniedThisWeek),
                  },
                ]}
              />
            ) : (
              <SkeletonGroup accessibilityLabel={logCopy.loadingLabel}>
                <SkeletonBlock height={76} shape="card" />
              </SkeletonGroup>
            )}
            <ChipGroup
              accessibilityLabel={logCopy.filterLabel}
              options={FILTER_OPTIONS}
              value={filter}
              onChangeValue={setFilter}
            />
            {!isLoaded ? (
              <SkeletonGroup accessibilityLabel={logCopy.loadingLabel}>
                <SkeletonListCard rowCount={5} />
              </SkeletonGroup>
            ) : isEmpty ? (
              <EmptyState
                variant="inline"
                icon="clock"
                title={logCopy.emptyFilter(logCopy.filters[filter])}
              />
            ) : (
              dayGroups.map((dayGroup) => (
                <View key={dayGroup.key} style={styles.dayGroup}>
                  <AppText variant="eyebrow" tone="secondary">
                    {dayGroup.label}
                  </AppText>
                  <ListCard
                    accessibilityLabel={logCopy.listLabel(
                      dayGroup.label,
                      dayGroup.visits.length,
                    )}
                  >
                    {dayGroup.visits.map((visit) => (
                      <VisitRow key={visit.visitId} visit={visit} />
                    ))}
                  </ListCard>
                </View>
              ))
            )}
            {visitsQuery.isFetchingNextPage ? (
              <SkeletonGroup accessibilityLabel={logCopy.loadingMore}>
                <SkeletonBlock height={64} shape="card" />
              </SkeletonGroup>
            ) : null}
            {visitsQuery.isFetchNextPageError ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void visitsQuery.fetchNextPage()}
                style={[
                  styles.retryRow,
                  {
                    minHeight: theme.sizes.touchTarget,
                    borderRadius: theme.radii.card,
                    backgroundColor: theme.colors.surface,
                  },
                ]}
              >
                <Icon
                  name="refresh"
                  size={16}
                  color={theme.colors.textSecondary}
                />
                <AppText variant="bodySmall" tone="secondary">
                  {logCopy.loadMoreFailed}
                </AppText>
              </Pressable>
            ) : null}
          </>
        )}
        <Footnote icon="lock">{logCopy.footer}</Footnote>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingTop: 8, paddingBottom: 32 },
  dayGroup: { gap: 8 },
  retryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
