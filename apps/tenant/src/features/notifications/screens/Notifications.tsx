// 29 · Notifications (Notifications.dc.html)
import {
  AppText,
  Button,
  EmptyState,
  HeaderBar,
  Icon,
  Screen,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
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
import { analytics } from "../../../lib/analytics";
import { openDeepLink } from "../../../app/navigation/deepLinks";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { serverNow } from "../../../lib/serverClock";
import { NotificationCard } from "../components/NotificationCard";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "../hooks/useNotifications";
import {
  type InboxTab,
  type Notification,
  INBOX_TABS,
  groupNotifications,
  isExpandedInPlace,
  notificationLink,
  notificationTenancyId,
} from "../model/notificationView";

const LOAD_MORE_DISTANCE = 480;
const SKELETON_CARD_HEIGHT = 92;

const TAB_OPTIONS = INBOX_TABS.map((tab) => ({
  value: tab,
  label: copy.notifications.inbox.tabs[tab],
}));

/**
 * The notification centre: "All" / "Gate" / "Money", cards grouped into
 * today and earlier. Tapping a card marks it read and opens what it is
 * about; an estate announcement opens in place. "Mark all read" clears
 * the unread count, which Home's bell follows.
 */
export function Notifications() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const [tab, setTab] = useState<InboxTab>("ALL");
  const [isPullRefreshing, setPullRefreshing] = useState(false);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const notificationsQuery = useNotifications(tab);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const inboxCopy = copy.notifications.inbox;

  const pages = notificationsQuery.data?.pages;
  const notifications = pages?.flatMap((page) => page.items) ?? [];
  const unreadCount = pages?.[0]?.unread ?? 0;
  const hasUnread =
    unreadCount > 0 ||
    notifications.some((notification) => notification.readAt === null);
  const now = serverNow();
  const groups = groupNotifications(notifications, now);

  function refresh() {
    setPullRefreshing(true);
    void notificationsQuery.refetch().finally(() => setPullRefreshing(false));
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
      notificationsQuery.hasNextPage &&
      !notificationsQuery.isFetchingNextPage &&
      !notificationsQuery.isFetchNextPageError
    ) {
      void notificationsQuery.fetchNextPage();
    }
  }

  function openNotification(notification: Notification) {
    analytics.track("notification_opened", {
      type: notification.type,
      surface: "inbox",
    });
    if (notification.readAt === null) {
      markRead.mutate(notification.id);
    }
    if (isExpandedInPlace(notification)) {
      setExpandedIds((currentIds) => {
        const nextIds = new Set(currentIds);
        if (nextIds.has(notification.id)) {
          nextIds.delete(notification.id);
        } else {
          nextIds.add(notification.id);
        }
        return nextIds;
      });
      return;
    }
    const link = notificationLink(notification);
    if (link !== null) {
      openDeepLink(link, { tenancyId: notificationTenancyId(notification) });
    }
  }

  const header = (
    <HeaderBar
      title={inboxCopy.title}
      onBackPress={() => navigation.goBack()}
      rightSlot={
        hasUnread ? (
          <Button
            label={inboxCopy.markAllRead}
            variant="text"
            dimension="small"
            isBlock={false}
            disabled={markAllRead.isPending}
            onPress={() =>
              markAllRead.mutate(undefined, {
                onError: () => showToast(inboxCopy.markAllFailed),
              })
            }
          />
        ) : undefined
      }
    />
  );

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
        <SegmentedControl
          accessibilityLabel={inboxCopy.tabsLabel}
          options={TAB_OPTIONS}
          value={tab}
          onChangeValue={setTab}
        />
        <StaleDataBanner
          error={notificationsQuery.data ? notificationsQuery.error : null}
          dataUpdatedAt={notificationsQuery.dataUpdatedAt}
          onRetryPress={refresh}
        />
        {pages === undefined ? (
          notificationsQuery.isError ? (
            <LoadFailedState
              title={inboxCopy.errorTitle}
              error={notificationsQuery.error}
              onRetryPress={() => void notificationsQuery.refetch()}
              isRetrying={notificationsQuery.isFetching}
            />
          ) : (
            <SkeletonGroup accessibilityLabel={inboxCopy.loadingLabel}>
              <View style={styles.group}>
                <SkeletonBlock height={SKELETON_CARD_HEIGHT} shape="card" />
                <SkeletonBlock height={SKELETON_CARD_HEIGHT} shape="card" />
                <SkeletonBlock height={SKELETON_CARD_HEIGHT} shape="card" />
              </View>
            </SkeletonGroup>
          )
        ) : notifications.length === 0 ? (
          <EmptyState
            icon="bell"
            title={inboxCopy.emptyTitle}
            body={inboxCopy.emptyBody}
          />
        ) : (
          groups.map((group) => (
            <View key={group.key} style={styles.group}>
              <AppText variant="eyebrow" tone="secondary">
                {group.label}
              </AppText>
              {group.notifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  now={now}
                  isExpanded={expandedIds.has(notification.id)}
                  onPress={() => openNotification(notification)}
                />
              ))}
            </View>
          ))
        )}
        {notificationsQuery.isFetchingNextPage ? (
          <SkeletonGroup accessibilityLabel={inboxCopy.loadingMore}>
            <SkeletonBlock height={SKELETON_CARD_HEIGHT} shape="card" />
          </SkeletonGroup>
        ) : null}
        {notificationsQuery.isFetchNextPageError ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void notificationsQuery.fetchNextPage()}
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
              {inboxCopy.loadMoreFailed}
            </AppText>
          </Pressable>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingTop: 8, paddingBottom: 32 },
  group: { gap: 10 },
  retryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
