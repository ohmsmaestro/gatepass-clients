// 17 · Passes (Passes.dc.html) and 18 · Passes (empty) (PassesEmpty.dc.html)
import { formatRelativeDayAndTime, formatTime } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  ErrorState,
  FloatingActionButton,
  Footnote,
  Icon,
  LargeTitleHeader,
  ListCard,
  Screen,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  StatStrip,
  type StatStripCell,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { lineColors } from "@gatepass/tokens";
import { useIsFocused } from "@react-navigation/native";
import { useState } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import type { PassListTab } from "../../../data/keys";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsGateAccessPaused } from "../../../state/gateAccess";
import { PassRow } from "../components/PassRow";
import { PassesEmptyIllustration } from "../components/PassesEmptyIllustration";
import { RejectedPassRow } from "../components/RejectedPassRow";
import { useOwnerFirstName } from "../hooks/usePassHome";
import { usePassOptions, usePasses } from "../hooks/usePasses";
import {
  type OfflinePassQueueItem,
  offlinePassAsPass,
  removeOfflinePass,
  useOfflinePassQueue,
} from "../offline/offlinePassCreation";
import { type Pass, passRowTarget } from "../model/passView";

const TABS: readonly { value: PassListTab; label: string }[] = [
  { value: "ACTIVE", label: copy.passes.list.tabActive },
  { value: "UPCOMING", label: copy.passes.list.tabUpcoming },
  { value: "PAST", label: copy.passes.list.tabPast },
];

/** The next page is asked for this far above the end of the list. */
const LOAD_MORE_DISTANCE = 240;
/** The tab bar covers the bottom inset. */
const TAB_SCREEN_EDGES = ["top", "left", "right"] as const;

/**
 * The Passes tab: today's gate summary and the unit's passes as Active,
 * Upcoming and Past, with the passes made offline that still wait to
 * sync first under Active. With no pass at all it is the empty screen
 * (18); a household member without the Passes permission sees why instead.
 */
export function Passes() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const isFocused = useIsFocused();
  const tenantContext = useTenantContext();
  const canManagePasses = useCan("passes.manage");
  const ownerFirstName = useOwnerFirstName();
  // The estate paused gate access (TEN-219): red banner, no new passes.
  const isAccessPaused = useIsGateAccessPaused(tenantContext?.tenancyId);
  // Passes made without internet that the platform has not stored yet.
  const queuedPasses = useOfflinePassQueue(tenantContext?.tenancyId ?? "");
  const [tab, setTab] = useState<PassListTab>("ACTIVE");
  const [isPullRefreshing, setPullRefreshing] = useState(false);
  // All three lists are read: the empty screen needs to know none has a pass.
  const listQueries = {
    ACTIVE: usePasses("ACTIVE", { isEnabled: canManagePasses }),
    UPCOMING: usePasses("UPCOMING", { isEnabled: canManagePasses }),
    PAST: usePasses("PAST", { isEnabled: canManagePasses }),
  };
  const passOptionsQuery = usePassOptions({
    isEnabled: canManagePasses && isFocused,
  });
  const listQuery = listQueries[tab];
  const now = new Date();

  const unitLabel = tenantContext?.unitLabel ?? "";
  const estateName = tenantContext?.estateName ?? "";
  const canAddStaff =
    passOptionsQuery.data?.limits.residentsCanAddStaff !== false;
  const accessPausedBanner = isAccessPaused ? (
    <Banner
      tone="deny"
      icon="lock"
      announce="alert"
      message={
        unitLabel && estateName
          ? copy.passes.newPass.accessPaused(estateName, unitLabel)
          : copy.passes.newPass.accessPausedNoHome
      }
    />
  ) : null;

  if (!canManagePasses) {
    return (
      <Screen edges={TAB_SCREEN_EDGES}>
        <LargeTitleHeader title={copy.passes.list.title} />
        <ErrorState
          title={copy.passes.list.noPermissionTitle(unitLabel)}
          body={copy.passes.list.noPermissionBody(ownerFirstName)}
        />
      </Screen>
    );
  }

  const queries = Object.values(listQueries);
  const firstPages = queries.map((query) => query.data?.pages[0]);
  const hasLoadedEveryTab = firstPages.every((page) => page !== undefined);
  const hasNoPasses =
    hasLoadedEveryTab &&
    queuedPasses.length === 0 &&
    firstPages.every((page) => page?.items.length === 0);
  const failedQuery = queries.find(
    (query) => query.isError && query.data === undefined,
  );

  function refresh() {
    setPullRefreshing(true);
    void Promise.all(queries.map((query) => query.refetch())).finally(() =>
      setPullRefreshing(false),
    );
  }

  function openPass(pass: Pass) {
    navigation.navigate(passRowTarget(pass), { passId: pass.id });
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
      listQuery.hasNextPage &&
      !listQuery.isFetchingNextPage &&
      !listQuery.isFetchNextPageError
    ) {
      void listQuery.fetchNextPage();
    }
  }

  if (
    failedQuery &&
    !hasLoadedEveryTab &&
    listQuery.data === undefined &&
    queuedPasses.length === 0
  ) {
    return (
      <Screen edges={TAB_SCREEN_EDGES}>
        <LargeTitleHeader title={copy.passes.list.title} />
        <LoadFailedState
          title={copy.passes.list.errorTitle}
          error={failedQuery.error}
          onRetryPress={refresh}
          isRetrying={queries.some((query) => query.isFetching)}
        />
      </Screen>
    );
  }

  if (hasNoPasses) {
    // 18 · Passes (empty): no sub-header, visit log, summary or tabs.
    return (
      <Screen edges={TAB_SCREEN_EDGES} margin="none" isScrollable={false}>
        <ScrollView
          contentContainerStyle={[
            styles.emptyContent,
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
          <LargeTitleHeader title={copy.passes.list.title} />
          {accessPausedBanner}
          <View style={styles.emptyBody}>
            <PassesEmptyIllustration />
            <AppText variant="heading" align="center">
              {copy.passes.empty.heading}
            </AppText>
            <AppText tone="secondary" align="center">
              {copy.passes.empty.body}
            </AppText>
            <View style={styles.emptyActions}>
              <Button
                label={copy.passes.empty.makePass}
                disabled={isAccessPaused}
                leadingIcon={
                  <Icon name="plus" size={18} color={theme.colors.actionText} />
                }
                onPress={() => navigation.navigate("NewPass")}
              />
              {canAddStaff && !isAccessPaused ? (
                <TextLink
                  label={copy.passes.empty.staffLink}
                  align="center"
                  onPress={() => navigation.navigate("StaffPass")}
                />
              ) : null}
            </View>
          </View>
        </ScrollView>
      </Screen>
    );
  }

  const summary = listQuery.data?.pages[0]?.summary ?? firstPages.find(Boolean)?.summary;
  const summaryCells: StatStripCell[] = summary
    ? [
        {
          key: "active",
          label: copy.passes.list.activeLabel,
          value: String(summary.active),
          detail: copy.passes.list.activeDetail,
        },
        {
          key: "inside",
          label: copy.passes.list.insideLabel,
          value: String(summary.insideNow.length),
          detail:
            summary.insideNow.length > 0
              ? summary.insideNow
                  .map((insideVisitor) => insideVisitor.firstName)
                  .join(", ")
              : copy.passes.list.insideNobody,
          hasLiveDot: summary.insideNow.length > 0,
        },
        {
          key: "next",
          label: copy.passes.list.nextArrivalLabel,
          // The design draws the time without am / pm: "3:30".
          value: summary.nextArrival
            ? formatTime(summary.nextArrival.at).slice(0, -3)
            : copy.passes.list.nextArrivalNone,
          detail: summary.nextArrival
            ? summary.nextArrival.firstName
            : copy.passes.list.nextArrivalNoneDetail,
        },
      ]
    : [];

  const passes = listQuery.data?.pages.flatMap((page) => page.items) ?? [];
  // Waiting passes lead the Active tab; a synced pass is in the list itself.
  const listedPassIds = new Set(passes.map((pass) => pass.id));
  const queuedOnTab =
    tab === "ACTIVE"
      ? queuedPasses.filter(
          (queuedPass) => !listedPassIds.has(queuedPass.clientRef),
        )
      : [];
  const waitingPasses = queuedOnTab.filter(
    (queuedPass) => queuedPass.state !== "REJECTED",
  );
  const rejectedPasses = queuedOnTab.filter(
    (queuedPass) => queuedPass.state === "REJECTED",
  );
  const tabLabel =
    TABS.find((tabOption) => tabOption.value === tab)?.label ?? "";

  return (
    <Screen edges={TAB_SCREEN_EDGES} margin="none" isScrollable={false}>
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
        <LargeTitleHeader
          title={copy.passes.list.title}
          subtitle={
            unitLabel && estateName
              ? copy.passes.list.subtitle(unitLabel, estateName)
              : undefined
          }
          rightSlot={
            <Button
              label={copy.passes.list.visitLog}
              variant="secondary"
              dimension="small"
              shape="pill"
              isBlock={false}
              leadingIcon={
                <Icon name="clock" size={16} color={theme.colors.textPrimary} />
              }
              onPress={() => navigation.navigate("VisitLog")}
            />
          }
        />
        {accessPausedBanner}
        <StaleDataBanner
          error={listQuery.data ? listQuery.error : null}
          dataUpdatedAt={listQuery.dataUpdatedAt}
          onRetryPress={refresh}
        />
        {listQuery.data && listQuery.isError && !listQuery.isFetchNextPageError ? (
          <AppText variant="meta" tone="secondary">
            {copy.passes.list.lastUpdated(
              formatRelativeDayAndTime(listQuery.dataUpdatedAt),
            )}
          </AppText>
        ) : null}
        {summaryCells.length > 0 ? (
          <StatStrip
            accessibilityLabel={copy.passes.list.summaryLabel}
            cells={summaryCells}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.passes.list.loadingLabel}>
            <SkeletonBlock height={92} shape="card" />
          </SkeletonGroup>
        )}
        <SegmentedControl
          accessibilityLabel={copy.passes.list.tabsLabel}
          options={TABS}
          value={tab}
          onChangeValue={setTab}
        />
        {rejectedPasses.map((queuedPass) => (
          <RejectedPassRow
            key={queuedPass.clientRef}
            queuedPass={queuedPass}
            onRemovePress={() => void removeOfflinePass(queuedPass.clientRef)}
          />
        ))}
        {waitingPasses.length > 0 && listQuery.data === undefined ? (
          <ListCard accessibilityLabel={copy.passes.list.listLabel(tabLabel)}>
            {waitingPasses.map((queuedPass) => (
              <WaitingPassRow
                key={queuedPass.clientRef}
                queuedPass={queuedPass}
                now={now}
              />
            ))}
          </ListCard>
        ) : null}
        {listQuery.data === undefined ? (
          listQuery.isError ? (
            <RetryRow
              label={copy.passes.list.retryRow}
              onPress={() => void listQuery.refetch()}
            />
          ) : (
            <SkeletonGroup accessibilityLabel={copy.passes.list.loadingLabel}>
              <SkeletonListCard rowCount={4} />
            </SkeletonGroup>
          )
        ) : passes.length === 0 && waitingPasses.length === 0 ? (
          <AppText tone="secondary" align="center" style={styles.tabEmpty}>
            {copy.passes.list.tabEmpty}
          </AppText>
        ) : (
          <ListCard accessibilityLabel={copy.passes.list.listLabel(tabLabel)}>
            {waitingPasses.map((queuedPass) => (
              <WaitingPassRow
                key={queuedPass.clientRef}
                queuedPass={queuedPass}
                now={now}
              />
            ))}
            {passes.map((pass) => (
              <PassRow
                key={pass.id}
                pass={pass}
                now={now}
                onPress={() => openPass(pass)}
              />
            ))}
          </ListCard>
        )}
        {listQuery.isFetchingNextPage ? (
          <SkeletonGroup accessibilityLabel={copy.passes.list.loadingLabel}>
            <SkeletonBlock height={64} shape="card" />
          </SkeletonGroup>
        ) : null}
        {listQuery.isFetchNextPageError ? (
          <RetryRow
            label={copy.passes.list.loadMoreFailed}
            onPress={() => void listQuery.fetchNextPage()}
          />
        ) : null}
        {canAddStaff ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isAccessPaused }}
            disabled={isAccessPaused}
            onPress={() => navigation.navigate("StaffPass")}
            style={({ pressed }) => [
              styles.staffCard,
              {
                opacity: isAccessPaused ? 0.4 : 1,
                borderRadius: theme.radii.card,
                borderColor: lineColors.dashed,
                transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
              },
            ]}
          >
            <Icon name="repeat" size={22} color={theme.colors.accent} />
            <View style={styles.staffWords}>
              <AppText variant="body" weight="bold">
                {copy.passes.list.staffCardTitle}
              </AppText>
              <AppText variant="bodySmall" tone="secondary">
                {copy.passes.list.staffCardBody}
              </AppText>
            </View>
            <Icon
              name="chevronRight"
              size={18}
              color={theme.colors.textSecondary}
            />
          </Pressable>
        ) : null}
        <Footnote icon="info">{copy.passes.list.note}</Footnote>
      </ScrollView>
      <FloatingActionButton
        label={copy.passes.list.newPass}
        isDisabled={isAccessPaused}
        onPress={() => navigation.navigate("NewPass")}
      />
    </Screen>
  );
}

/** A pass made offline, listed with the chip "Waiting"; it opens 20 with its QR and code. */
function WaitingPassRow({
  queuedPass,
  now,
}: {
  queuedPass: OfflinePassQueueItem;
  now: Date;
}) {
  const navigation = useTenantNavigation();
  return (
    <PassRow
      pass={offlinePassAsPass(queuedPass, now)}
      now={now}
      statusChip={{ label: copy.passes.status.waiting, tone: "check" }}
      onPress={() =>
        navigation.navigate("PassShare", { passId: queuedPass.clientRef })
      }
    />
  );
}

function RetryRow({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.retryRow,
        {
          minHeight: theme.sizes.touchTarget,
          borderRadius: theme.radii.card,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <Icon name="refresh" size={16} color={theme.colors.textSecondary} />
      <AppText variant="bodySmall" tone="secondary">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Room under the list for the floating button.
  content: { gap: 16, paddingTop: 16, paddingBottom: 104 },
  emptyContent: { flexGrow: 1, paddingTop: 16, paddingBottom: 32 },
  emptyBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingVertical: 24,
  },
  emptyActions: { alignSelf: "stretch", gap: 12, marginTop: 12 },
  tabEmpty: { paddingVertical: 28 },
  staffCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  staffWords: { flex: 1, gap: 2 },
  retryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
