// 111 · Landlord dashboard (Landlord.dc.html)
import { formatDayDateAndTime, greetingForTimeOfDay } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Avatar,
  Banner,
  Card,
  EmptyState,
  IconButton,
  ListCard,
  type QuickAction,
  QuickActionGrid,
  SectionHeading,
  SegmentedControl,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  useTheme,
} from "@gatepass/mobile-ui";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useCan, useLandlordContext } from "../../../shared/access/can";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import {
  TabScreenFrame,
  UnitRentRow,
  rentStatusPresentation,
  useProperties,
} from "../../portfolio";
import { CollectionsCard } from "../components/CollectionsCard";
import { NeedsYouCard } from "../components/NeedsYouCard";
import { SetupChecklist, type SetupStep } from "../components/SetupChecklist";
import { useDashboard } from "../hooks/useDashboard";
import {
  useOnboardingStatus,
  usePayoutHold,
  useUnreadNotificationCount,
} from "../hooks/useSetupStatus";
import {
  type DueFilter,
  type NeedsYouItem,
  matchesDueFilter,
  needsYouPresentation,
  reportUnknownNeedsYouKinds,
} from "../model/needsYou";
import { analytics } from "../../../shared/analytics/analytics";
import { useTrackWhen } from "../../../shared/analytics/analytics";

const DUE_FILTER_OPTIONS: readonly { value: DueFilter; label: string }[] = [
  { value: "ALL", label: copy.s111.filterAll },
  { value: "OWING", label: copy.s111.filterOwing },
  { value: "PAID", label: copy.s111.filterPaid },
];

function initialsOf(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

/** "Palm Estate", "Palm Estate and Yaba Lofts", "Palm Estate, Yaba Lofts and Ikoyi Terrace". */
function joinNames(names: readonly string[]): string {
  if (names.length <= 1) {
    return names[0] ?? "";
  }
  return `${names.slice(0, -1).join(", ")} ${copy.s111.and} ${names[names.length - 1] ?? ""}`;
}

/**
 * Overview tab. A landlord, or a caretaker who sees the ledger, gets the
 * cycle's collections, the tasks that need them and the units due this
 * cycle. Until set-up is complete the collections card gives way to the
 * checklist. The platform says whether the caller sees money
 * (`moneyVisible`): a caretaker who does not gets the "You’re helping
 * run …" card and only the quick actions they may use.
 */
export function DashboardScreen() {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const landlordContext = useLandlordContext();
  const user = useSessionStore((session) => session.user);
  const canSeeMoney = useCan("money.view");
  const canManageProperties = useCan("property.manage");
  const canManagePayouts = useCan("payout.manage");
  const canInvite = useCan("tenant.invite");
  const canRecord = useCan("offapp.record");
  const canManageReminders = useCan("reminders.manage");

  const dashboardQuery = useDashboard();
  const propertiesQuery = useProperties();
  const onboardingQuery = useOnboardingStatus({
    isEnabled: canManageProperties,
  });
  const payoutHoldQuery = usePayoutHold({ isEnabled: canManagePayouts });
  const unreadCountQuery = useUnreadNotificationCount();
  const [dueFilter, setDueFilter] = useState<DueFilter>("ALL");
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  const refresh = () => {
    setIsPullRefreshing(true);
    void Promise.all([
      dashboardQuery.refetch(),
      propertiesQuery.refetch(),
      canManageProperties ? onboardingQuery.refetch() : null,
      canManagePayouts ? payoutHoldQuery.refetch() : null,
      unreadCountQuery.refetch(),
    ]).finally(() => setIsPullRefreshing(false));
  };

  const properties = propertiesQuery.data;
  const unitCount = (properties ?? []).reduce(
    (total, property) => total + (property.unitCount ?? 0),
    0,
  );
  const unreadCount = unreadCountQuery.data ?? 0;
  const dashboard = dashboardQuery.data;
  // The platform's word once the dashboard has answered; the role's
  // permission until then, so a caretaker never sees a money skeleton.
  const showsMoney = dashboard?.moneyVisible ?? canSeeMoney;

  // A kind this version does not know is skipped below, and reported once
  // per answer.
  const receivedNeedsYouItems = dashboard?.needsYou;
  useEffect(() => {
    if (receivedNeedsYouItems) {
      reportUnknownNeedsYouKinds(receivedNeedsYouItems);
    }
  }, [receivedNeedsYouItems]);

  // Which dashboard the person met: the caretaker task home, the empty
  // one before the first property, or the one with units.
  useTrackWhen(properties !== undefined, () =>
    analytics.track("lnd_dashboard_viewed", {
      state: !showsMoney ? "caretaker" : unitCount === 0 ? "empty" : "units",
    }),
  );

  const setupSteps = useMemo((): SetupStep[] | null => {
    const onboarding = onboardingQuery.data;
    if (!onboarding) {
      return null;
    }
    const steps: SetupStep[] = [
      {
        key: "identity",
        title: copy.s111.setup.verifyIdentity,
        isDone: onboarding.kycStatus === "VERIFIED",
        onPress: destinations.openKyc,
      },
      {
        key: "payoutAccount",
        title: copy.s111.setup.addPayoutAccount,
        detail: copy.s111.setup.addPayoutAccountDetail,
        isDone: onboarding.payoutAccountSet,
        onPress: destinations.openPayoutSetup,
      },
      {
        key: "firstProperty",
        title: copy.s111.setup.addFirstProperty,
        isDone: onboarding.propertiesCount > 0,
        onPress: () => destinations.openAddProperty(),
      },
    ];
    return steps.every((step) => step.isDone) ? null : steps;
  }, [onboardingQuery.data, destinations]);

  const quickActions: QuickAction[] = [];
  if (canInvite) {
    quickActions.push({
      key: "invite",
      label: copy.s111.invite,
      icon: "people",
      tint: "green",
      onPress: () => destinations.openInviteTenant(),
    });
  }
  if (canRecord) {
    quickActions.push({
      key: "record",
      label: copy.s111.record,
      icon: "cash",
      tint: "purple",
      onPress: () => destinations.openRecordPayment(),
    });
  }
  if (canManageReminders) {
    quickActions.push({
      key: "reminders",
      label: copy.s111.reminders,
      icon: "bell",
      tint: "amber",
      onPress: destinations.openReminders,
    });
  }
  if (canManagePayouts) {
    quickActions.push({
      key: "payouts",
      label: copy.s111.payouts,
      icon: "bank",
      tint: "navy",
      // Called with the press event otherwise, which is not a month.
      onPress: () => destinations.openSettlements(),
    });
  }

  const openNeedsYouItem = (item: NeedsYouItem) => {
    analytics.track("lnd_needs_you_tapped", { type: item.type });
    switch (item.type) {
      case "DISPUTE":
        destinations.openDispute(item.id);
        break;
      case "INVITE_PENDING":
        destinations.openTenantInvites("WAITING");
        break;
      case "OFFAPP_AWAITING":
        destinations.openLedger();
        break;
      case "LATE_UNIT":
      case "PROPOSAL_COUNTERED":
        if (item.unitId) {
          destinations.openUnitDetail(item.unitId);
        }
        break;
    }
  };

  // A kind this version does not know is skipped, so the count matches the rows.
  const needsYouItems = (dashboard?.needsYou ?? []).filter(
    (item) => needsYouPresentation(item) !== null,
  );
  const dueRows = dashboard?.dueThisCycle ?? [];
  const visibleDueRows = dueRows.filter((dueRow) =>
    matchesDueFilter(dueRow.status, dueFilter),
  );

  const header = (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.s111.account}
        hitSlop={4}
        onPress={destinations.openAccount}
      >
        <Avatar
          initials={user ? initialsOf(user.firstName, user.lastName) : ""}
          tone="dark"
          dimension="compact"
        />
      </Pressable>
      <View style={styles.headerText}>
        <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
          {copy.s111.greeting(greetingForTimeOfDay(), user?.firstName ?? "")}
        </AppText>
        {properties ? (
          <Pressable
            accessibilityRole="link"
            hitSlop={{ top: 6, bottom: 12, left: 6, right: 6 }}
            onPress={destinations.openProperties}
          >
            <AppText variant="label" tone="secondary" numberOfLines={1}>
              {`${copy.s111.portfolioLink(properties.length, unitCount)} ›`}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <View>
        <IconButton
          icon="bell"
          accessibilityLabel={
            unreadCount > 0
              ? copy.s111.notificationsUnread(unreadCount)
              : copy.s111.notifications
          }
          onPress={destinations.openNotifications}
        />
        {unreadCount > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.unreadDot,
              {
                backgroundColor: theme.colors.status.deny.solid,
                borderColor: theme.colors.surface,
              },
            ]}
          />
        ) : null}
      </View>
      {canManageProperties ? (
        <IconButton
          icon="plus"
          accessibilityLabel={copy.s111.addProperty}
          onPress={() => destinations.openAddProperty()}
        />
      ) : null}
    </View>
  );

  const quickActionGrid =
    quickActions.length > 0 ? (
      <QuickActionGrid
        accessibilityLabel={copy.s111.quickActions}
        actions={quickActions.map((quickAction) => ({
          ...quickAction,
          onPress: () => {
            analytics.track("lnd_quick_action_tapped", {
              action: quickAction.key,
            });
            quickAction.onPress();
          },
        }))}
      />
    ) : null;

  const holdBanner = payoutHoldQuery.data ? (
    <Pressable
      accessibilityRole="link"
      onPress={destinations.openPayoutAccount}
    >
      <Banner
        tone="check"
        icon="clock"
        announce="status"
        message={copy.s111.payoutsResume(
          formatDayDateAndTime(payoutHoldQuery.data.until),
        )}
      />
    </Pressable>
  ) : null;

  // A caretaker who does not see the ledger: the task home, no money.
  if (!showsMoney) {
    const propertyNames = (properties ?? []).map((property) => property.name);
    return (
      <TabScreenFrame
        gap="dashboard"
        onRefresh={refresh}
        isRefreshing={isPullRefreshing}
      >
        {header}
        <StaleDataBanner
          error={properties ? propertiesQuery.error : null}
          dataUpdatedAt={propertiesQuery.dataUpdatedAt}
          onRetryPress={refresh}
        />
        {propertiesQuery.isPending ? (
          <SkeletonGroup accessibilityLabel={copy.s111.loading}>
            <SkeletonListCard rowCount={1} />
          </SkeletonGroup>
        ) : properties ? (
          <Card>
            <View style={styles.helpingCard}>
              <AppText variant="section">
                {propertyNames.length > 0
                  ? copy.s111.helpingRun(joinNames(propertyNames))
                  : copy.s111.helpingRunNoProperty(
                      landlordContext?.role === "CARETAKER"
                        ? landlordContext.landlordName
                        : "",
                    )}
              </AppText>
              {propertyNames.length > 0 ? (
                <AppText variant="bodySmall" tone="secondary">
                  {copy.s111.helpingRunDetail}
                </AppText>
              ) : null}
            </View>
          </Card>
        ) : (
          <LoadFailedState
            error={propertiesQuery.error}
            onRetryPress={refresh}
            isRetrying={propertiesQuery.isFetching}
          />
        )}
        {quickActionGrid}
      </TabScreenFrame>
    );
  }

  return (
    <TabScreenFrame
      gap="dashboard"
      onRefresh={refresh}
      isRefreshing={isPullRefreshing}
    >
      {header}
      {dashboard ? (
        <StaleDataBanner
          error={dashboardQuery.error}
          dataUpdatedAt={dashboardQuery.dataUpdatedAt}
          onRetryPress={refresh}
        />
      ) : null}
      {holdBanner}
      {setupSteps ? <SetupChecklist steps={setupSteps} /> : null}
      {dashboard ? (
        <>
          {setupSteps ||
          dashboard.collectedKobo === null ||
          dashboard.expectedKobo === null ? null : (
            <CollectionsCard
              dashboard={dashboard}
              collectedKobo={dashboard.collectedKobo}
              expectedKobo={dashboard.expectedKobo}
              onLedgerPress={destinations.openLedger}
              onNextPayoutPress={
                canManagePayouts
                  ? () => destinations.openSettlements()
                  : undefined
              }
            />
          )}
          {quickActionGrid}
          {needsYouItems.length > 0 ? (
            <View style={styles.section}>
              <SectionHeading
                title={copy.s111.needsYou}
                rightSlot={
                  <AppText variant="label" tone="secondary">
                    {copy.s111.itemCount(needsYouItems.length)}
                  </AppText>
                }
              />
              <NeedsYouCard
                items={needsYouItems}
                onItemPress={openNeedsYouItem}
              />
            </View>
          ) : null}
          <View style={styles.section}>
            <SectionHeading
              title={copy.s111.dueThisCycle}
              rightSlot={
                dueRows.length > 0 ? (
                  <View style={styles.filter}>
                    <SegmentedControl
                      accessibilityLabel={copy.s111.filterUnits}
                      options={DUE_FILTER_OPTIONS}
                      value={dueFilter}
                      onChangeValue={(nextFilter) => {
                        analytics.track("lnd_dashboard_filter_changed", {
                          filter: nextFilter,
                        });
                        setDueFilter(nextFilter);
                      }}
                    />
                  </View>
                ) : undefined
              }
            />
            {visibleDueRows.length > 0 ? (
              <ListCard accessibilityLabel={copy.s111.dueThisCycle}>
                {visibleDueRows.map((dueRow) => (
                  <UnitRentRow
                    key={dueRow.tenancyId}
                    code={dueRow.code}
                    unitName={dueRow.name}
                    detail={copy.s111.tenantAndProperty(
                      dueRow.tenantName,
                      dueRow.propertyName,
                    )}
                    rent={rentStatusPresentation(dueRow, "countdown")}
                    onPress={() => destinations.openUnitDetail(dueRow.unitId)}
                  />
                ))}
              </ListCard>
            ) : (
              <Card isPadded={false}>
                <EmptyState
                  variant="inline"
                  title={
                    dueRows.length === 0
                      ? copy.s111.noRentDue
                      : copy.s111.nothingHere
                  }
                />
              </Card>
            )}
          </View>
        </>
      ) : dashboardQuery.isPending ? (
        <SkeletonGroup accessibilityLabel={copy.s111.loading}>
          {setupSteps ? null : <SkeletonHero />}
          <SkeletonListCard rowCount={3} />
          <SkeletonListCard rowCount={4} />
        </SkeletonGroup>
      ) : (
        <>
          <LoadFailedState
            error={dashboardQuery.error}
            onRetryPress={refresh}
            isRetrying={dashboardQuery.isFetching}
          />
          {quickActionGrid}
        </>
      )}
    </TabScreenFrame>
  );
}

const UNREAD_DOT_EDGE = 10;

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerText: { flex: 1, gap: 1 },
  unreadDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: UNREAD_DOT_EDGE,
    height: UNREAD_DOT_EDGE,
    borderRadius: UNREAD_DOT_EDGE / 2,
    borderWidth: 2,
  },
  section: { gap: 12 },
  filter: { width: 190 },
  helpingCard: { gap: 6 },
});
