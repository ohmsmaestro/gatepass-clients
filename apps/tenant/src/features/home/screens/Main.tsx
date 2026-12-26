// 16 · Tenant home (Main.dc.html)
import {
  firstNameOf,
  formatDate,
  formatRelativeDayAndTime,
  greetingForTimeOfDay,
} from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  EmptyState,
  ErrorState,
  type QuickAction,
  QuickActionGrid,
  Screen,
  SectionHeading,
  StatStrip,
  type StatStripCell,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsGateAccessPaused } from "../../../state/gateAccess";
import { PushHealthBanner } from "../../notifications/shared";
import { PendingPaymentBanner } from "../../payments";
import { useTenancy } from "../../tenancy";
import { homeAccessOf } from "../api/homeApi";
import { EstateNoticeCard } from "../components/EstateNoticeCard";
import { ExpectedToday } from "../components/ExpectedToday";
import { HomeHeader } from "../components/HomeHeader";
import { HomeSkeleton } from "../components/HomeSkeleton";
import { RecentPayments } from "../components/RecentPayments";
import { RentCard } from "../components/RentCard";
import {
  WalkInApprovalCard,
  useHeldWalkInRequest,
} from "../components/WalkInApprovalCard";
import { useBalanceMask } from "../hooks/useBalanceMask";
import { useHome } from "../hooks/useHome";
import { billsCell, expectedRowTarget } from "../model/homeView";

/** How many homes the signed-in user can switch between. */
function useHomeCount(): number {
  const memberships = useSessionStore((session) => session.memberships);
  if (memberships === null) {
    return 0;
  }
  return (
    memberships.tenancies.length +
    memberships.householdOf.filter(
      (membership) => membership.status !== "REMOVED",
    ).length
  );
}

/**
 * The day an ending tenancy ends, for the amber banner (TEN-218): the
 * move-out day, or the last day of the period. The tenancy is read only
 * when the session says the home is `ENDING` (the tenant's own homes;
 * a household member's membership does not carry it).
 */
function useEndingTenancyDate(): string | undefined {
  const isEnding = useSessionStore(
    (session) =>
      session.memberships?.tenancies.some(
        (tenancy) =>
          tenancy.tenancyId === session.activeTenancyId &&
          tenancy.status === "ENDING",
      ) === true,
  );
  const tenancy = useTenancy({ isEnabled: isEnding }).data;
  if (!isEnding || tenancy?.status !== "ENDING") {
    return undefined;
  }
  return tenancy.end?.moveOutOn ?? tenancy.period.endsOn;
}

/**
 * Home of the signed-in resident: the walk-in request, rent, quick
 * actions, today's numbers, expected visitors, the estate notice and
 * recent payments. What a household member may not see is not drawn.
 */
export function Main() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const isFocused = useIsFocused();
  const user = useSessionStore((session) => session.user);
  const tenantContext = useTenantContext();
  const homeCount = useHomeCount();
  const canSeeMoney = useCan("money.view");
  const canManagePasses = useCan("passes.manage");
  const canAnswerWalkIn = useCan("walkIn.answer");
  const canBuyPower = useCan("power.buy");
  const homeQuery = useHome({ isOnScreen: isFocused });
  const [isPullRefreshing, setPullRefreshing] = useState(false);
  const balanceMask = useBalanceMask();
  // The estate paused gate access (TEN-219): red banner, no new passes.
  const isAccessPaused = useIsGateAccessPaused(tenantContext?.tenancyId);
  const endingTenancyEndsOn = useEndingTenancyDate();

  const home = homeQuery.data;
  const hasHome = home !== undefined;
  const hasWalkIn = home?.activeWalkIn !== undefined;
  const role = tenantContext?.role;
  useEffect(() => {
    if (isFocused && hasHome && role !== undefined) {
      analytics.track("home_viewed", {
        role,
        has_walk_in: hasWalkIn,
        offline: false,
      });
    }
    // One event per visit to Home; a walk-in arriving later is not a new view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused, hasHome, role]);
  const heldWalkIn = useHeldWalkInRequest(home?.activeWalkIn);
  const fullName = user ? `${user.firstName} ${user.lastName}` : "";
  const unitLabel = home?.unit.label ?? tenantContext?.unitLabel ?? "";
  const estateName = home?.estate.name ?? tenantContext?.estateName ?? "";
  // The estate as the paused-access block names it, when Home states one.
  const pausedEstateName =
    (home ? homeAccessOf(home)?.estateName : undefined) || estateName;
  const homeLabel =
    unitLabel && estateName
      ? copy.home.header.unitChip(unitLabel, estateName)
      : unitLabel;

  function refresh() {
    setPullRefreshing(true);
    void homeQuery.refetch().finally(() => setPullRefreshing(false));
  }

  const header = (
    <HomeHeader
      initials={initialsOf(fullName)}
      title={copy.home.header.greeting(
        greetingForTimeOfDay(),
        user ? firstNameOf(user.firstName) : "",
      )}
      homeLabel={homeLabel}
      onAvatarPress={() => navigation.navigate("MeStack")}
      onHomePress={
        homeCount > 1
          ? () => navigation.navigate("UnitSwitcherSheet")
          : undefined
      }
      onBellPress={() => navigation.navigate("Notifications")}
      unreadCount={home?.unreadNotifications ?? 0}
    />
  );

  if (tenantContext === null && home === undefined) {
    // Signed in, but not (or no longer) part of the active home.
    return (
      <Screen edges={TAB_SCREEN_EDGES} contentStyle={styles.content}>
        {header}
        {homeCount > 0 ? (
          <ErrorState
            title={
              unitLabel
                ? copy.home.states.noAccessTitle(unitLabel)
                : copy.home.states.noAccessFallback
            }
            retryLabel={copy.home.states.yourHomes}
            onRetryPress={() => navigation.navigate("UnitSwitcherSheet")}
          />
        ) : (
          <EmptyState
            icon="home"
            title={copy.home.states.noHomeTitle}
            body={copy.home.states.noHomeBody}
            action={{
              label: copy.home.states.joinHome,
              onPress: () => navigation.navigate("JoinInvite"),
            }}
          />
        )}
      </Screen>
    );
  }

  if (home === undefined) {
    return (
      <Screen edges={TAB_SCREEN_EDGES} contentStyle={styles.content}>
        {header}
        {homeQuery.isError ? (
          <LoadFailedState
            title={copy.home.states.errorTitle}
            error={homeQuery.error}
            onRetryPress={() => void homeQuery.refetch()}
            isRetrying={homeQuery.isFetching}
          />
        ) : (
          <HomeSkeleton />
        )}
      </Screen>
    );
  }

  const quickActions: QuickAction[] = [
    ...(canManagePasses
      ? [
          {
            key: "newPass",
            label: copy.home.quickActions.newPass,
            icon: "ticket",
            tint: "green",
            isDisabled: isAccessPaused,
            onPress: () => navigation.navigate("NewPass"),
          } satisfies QuickAction,
          {
            key: "event",
            label: copy.home.quickActions.event,
            icon: "people",
            tint: "purple",
            isDisabled: isAccessPaused,
            onPress: () => navigation.navigate("EventPass"),
          } satisfies QuickAction,
        ]
      : []),
    ...(canBuyPower
      ? [
          {
            key: "power",
            label: copy.home.quickActions.power,
            icon: "bolt",
            tint: "amber",
            onPress: () => navigation.navigate("Power"),
          } satisfies QuickAction,
        ]
      : []),
    ...(canSeeMoney
      ? [
          {
            key: "bills",
            label: copy.home.quickActions.bills,
            icon: "receipt",
            tint: "navy",
            onPress: () => navigation.navigate("Bills"),
          } satisfies QuickAction,
        ]
      : []),
  ];

  const todayCells: StatStripCell[] = [
    {
      key: "visitors",
      label: copy.home.today.visitorsLabel,
      value: String(home.stats.visitorsToday),
      detail: copy.home.today.insideNow(home.stats.insideNow),
      onPress: () => navigation.navigate("Passes"),
    },
    ...(home.power
      ? [
          {
            key: "power",
            label: copy.home.today.powerLabel,
            value: copy.home.today.powerValue(
              String(Math.round(home.power.kwhLeft * 10) / 10),
            ),
            detail: copy.home.today.powerDays(home.power.daysLeft),
            onPress: canBuyPower
              ? () => navigation.navigate("Power")
              : undefined,
          },
        ]
      : canBuyPower
        ? [
            {
              key: "power",
              label: copy.home.today.powerLabel,
              value: copy.home.today.noMeterValue,
              detail: copy.home.today.addMeter,
              onPress: () => navigation.navigate("AddMeter"),
            },
          ]
        : []),
    ...(canSeeMoney && home.bills
      ? [
          {
            key: "bills",
            label: copy.home.today.billsLabel,
            ...(balanceMask.isMasked && home.bills.amountDueKobo
              ? {
                  // Masked: the first tap shows the amounts.
                  ...billsCell(home.bills),
                  value: copy.home.rent.hiddenAmount,
                  onPress: balanceMask.reveal,
                }
              : {
                  ...billsCell(home.bills),
                  onPress: () => navigation.navigate("Bills"),
                }),
          },
        ]
      : []),
  ];

  return (
    <Screen edges={TAB_SCREEN_EDGES} margin="none" isScrollable={false}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          styles.scrollContent,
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
        {header}
        <StaleDataBanner
          error={homeQuery.error}
          dataUpdatedAt={homeQuery.dataUpdatedAt}
          onRetryPress={() => void homeQuery.refetch()}
        />
        {homeQuery.isError ? (
          <AppText variant="meta" tone="secondary">
            {copy.home.states.lastUpdated(
              formatRelativeDayAndTime(homeQuery.dataUpdatedAt),
            )}
          </AppText>
        ) : null}
        {isAccessPaused ? (
          <Banner
            tone="deny"
            icon="lock"
            announce="alert"
            message={
              unitLabel && pausedEstateName
                ? copy.home.banners.accessPaused(pausedEstateName, unitLabel)
                : copy.home.banners.accessPausedNoHome
            }
          />
        ) : null}
        {endingTenancyEndsOn ? (
          <Banner
            tone="check"
            icon="clock"
            message={copy.home.banners.tenancyEnds(
              formatDate(endingTenancyEndsOn),
            )}
          />
        ) : null}
        <PushHealthBanner />
        {canSeeMoney || canBuyPower ? <PendingPaymentBanner /> : null}
        {canAnswerWalkIn && heldWalkIn ? (
          <WalkInApprovalCard
            // A new request starts with a clean card.
            key={heldWalkIn.walkInRequest.id}
            walkInRequest={heldWalkIn.walkInRequest}
            hasLeftHome={heldWalkIn.hasLeftHome}
            onOpenPress={() =>
              navigation.navigate("WalkInRequest", {
                requestId: heldWalkIn.walkInRequest.id,
              })
            }
          />
        ) : null}
        {canSeeMoney && home.rent ? (
          <RentCard
            rent={home.rent}
            onTenancyPress={() =>
              navigation.navigate("MeStack", { screen: "Tenancy" })
            }
            onPayRentPress={() => navigation.navigate("PayRent")}
            isAmountMasked={balanceMask.isMasked}
            onRevealPress={balanceMask.reveal}
          />
        ) : null}
        {quickActions.length > 0 ? (
          <QuickActionGrid
            accessibilityLabel={copy.home.quickActions.groupLabel}
            actions={quickActions}
          />
        ) : null}
        <View style={styles.section}>
          <SectionHeading title={copy.home.today.heading} />
          <StatStrip
            accessibilityLabel={copy.home.today.heading}
            cells={todayCells}
          />
        </View>
        <ExpectedToday
          visitors={home.expectedToday}
          hasMore={home.expectedTodayMore === true}
          onAllPassesPress={() => navigation.navigate("Passes")}
          onVisitorPress={(visitor) =>
            navigation.navigate(expectedRowTarget(visitor), {
              passId: visitor.passId,
            })
          }
          onMakePassPress={
            canManagePasses && !isAccessPaused
              ? () => navigation.navigate("NewPass")
              : undefined
          }
        />
        {home.pinnedAnnouncement ? (
          <EstateNoticeCard
            announcement={home.pinnedAnnouncement}
            estateName={estateName}
            onPress={() => navigation.navigate("Notifications")}
          />
        ) : null}
        {canSeeMoney && home.recentPayments ? (
          <RecentPayments
            payments={home.recentPayments}
            onSeeAllPress={() => navigation.navigate("Payments")}
            onPaymentPress={(payment) =>
              // An electricity row opens its token; the others their receipt.
              navigation.navigate(
                payment.kind === "ELECTRICITY" ? "PowerPurchase" : "Receipt",
                { reference: payment.reference },
              )
            }
            areAmountsMasked={balanceMask.isMasked}
            onRevealPress={balanceMask.reveal}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

/** The tab bar covers the bottom inset. */
const TAB_SCREEN_EDGES = ["top", "left", "right"] as const;

const styles = StyleSheet.create({
  content: { gap: 24 },
  scrollContent: { paddingTop: 16, paddingBottom: 32 },
  section: { gap: 12 },
});
