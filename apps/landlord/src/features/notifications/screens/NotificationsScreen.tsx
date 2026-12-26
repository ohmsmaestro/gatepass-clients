// 136 · Notifications (LandlordNotifications.dc.html)
import {
  AppText,
  Button,
  EmptyState,
  HeaderBar,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { FlashList } from "@shopify/flash-list";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import {
  canOpenTarget,
  openLandlordTarget,
  targetFromNotification,
} from "../../../navigation/targets";
import { useLandlordContext } from "../../../shared/access/can";
import { NotificationCard } from "../../../shared/components/NotificationCard";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import {
  useMarkAllNotificationsRead,
  useNotificationInbox,
} from "../hooks/useNotificationInbox";
import {
  flattenInboxPages,
  type InboxListItem,
  type InboxNotification,
  inboxListItems,
  unreadNotificationIds,
} from "../model/notificationInbox";
import { analytics } from "../../../shared/analytics/analytics";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

const SKELETON_CARD_HEIGHT = 76;
const SKELETON_CARD_COUNT = 5;

/**
 * The inbox: what happened, newest first, under "Today" and "Earlier".
 * Opening it marks everything read once and clears the bell dot of 111;
 * the notifications that were unread keep their green dot for the visit.
 * A card opens what it is about by its type (receipt, dispute, reminders,
 * unit, ledger, settlements); "Settings" opens 143; back returns to the
 * previous screen, or to the dashboard.
 */
export function NotificationsScreen() {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openDashboard);
  const showToast = useToast();
  const landlordContext = useLandlordContext();
  const inboxQuery = useNotificationInbox();
  const { mutate: markAllRead, variables: unreadAtOpen } =
    useMarkAllNotificationsRead();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const notifications = useMemo(
    () => flattenInboxPages(inboxQuery.data?.pages ?? []),
    [inboxQuery.data],
  );
  const listItems = useMemo(
    () => inboxListItems(notifications),
    [notifications],
  );
  const unreadAtOpenIds = useMemo(
    () => new Set(unreadAtOpen ?? []),
    [unreadAtOpen],
  );

  // Once per visit, after the inbox of this visit has arrived.
  const hasMarkedRead = useRef(false);
  const unreadCount = inboxQuery.data?.pages[0]?.unread;
  useEffect(() => {
    if (
      hasMarkedRead.current ||
      !inboxQuery.isFetchedAfterMount ||
      unreadCount === undefined
    ) {
      return;
    }
    hasMarkedRead.current = true;
    if (unreadCount > 0) {
      markAllRead(unreadNotificationIds(notifications));
    }
  }, [inboxQuery.isFetchedAfterMount, unreadCount, notifications, markAllRead]);

  function refresh() {
    setIsRefreshing(true);
    void inboxQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function loadMore() {
    if (
      inboxQuery.hasNextPage &&
      !inboxQuery.isFetchingNextPage &&
      !inboxQuery.isFetchNextPageError
    ) {
      void inboxQuery.fetchNextPage();
    }
  }

  function open(notification: InboxNotification) {
    const target = targetFromNotification(notification.type, notification.data);
    if (!canOpenTarget(landlordContext, target)) {
      analytics.track("lnd_gated_action_blocked", { action: target.route });
      showToast(copy.states.landlordOnly);
      return;
    }
    analytics.track("lnd_notification_opened", { type: notification.type });
    openLandlordTarget(target);
  }

  /** A notification whose target is this inbox leads nowhere. */
  function isOpenable(notification: InboxNotification): boolean {
    return (
      targetFromNotification(notification.type, notification.data).route !==
      "Notifications"
    );
  }

  function renderListItem({ item: listItem }: { item: InboxListItem }) {
    if (listItem.kind === "heading") {
      return (
        <AppText
          variant="eyebrow"
          tone="secondary"
          accessibilityRole="header"
          style={styles.heading}
        >
          {listItem.title}
        </AppText>
      );
    }
    const { notification } = listItem;
    return (
      <NotificationCard
        icon={listItem.appearance.icon}
        tone={listItem.appearance.tone}
        title={notification.title}
        timeLabel={listItem.timeLabel}
        contextLine={notification.body}
        isUnread={
          notification.readAt === null || unreadAtOpenIds.has(notification.id)
        }
        unreadAccessibilityLabel={copy.s136.unread}
        onPress={
          isOpenable(notification) ? () => open(notification) : undefined
        }
      />
    );
  }

  function renderListFooter() {
    if (inboxQuery.isFetchingNextPage) {
      return (
        <View style={styles.footer}>
          <ActivityIndicator
            accessibilityLabel={copy.s136.loadingMore}
            color={theme.colors.accent}
          />
        </View>
      );
    }
    if (inboxQuery.isFetchNextPageError) {
      return (
        <View style={styles.footer}>
          <AppText variant="bodySmall" tone="secondary" align="center">
            {copy.s136.loadMoreFailed}
          </AppText>
          <Button
            label={copy.common.tryAgain}
            variant="link"
            dimension="small"
            isBlock={false}
            onPress={() => void inboxQuery.fetchNextPage()}
          />
        </View>
      );
    }
    return null;
  }

  function renderContent() {
    if (inboxQuery.data === undefined) {
      if (inboxQuery.isError) {
        return (
          <LoadFailedState
            error={inboxQuery.error}
            onRetryPress={() => void inboxQuery.refetch()}
            isRetrying={inboxQuery.isFetching}
          />
        );
      }
      return (
        <SkeletonGroup accessibilityLabel={copy.s136.loading}>
          <SkeletonBlock height={14} width={64} shape="line" />
          {Array.from({ length: SKELETON_CARD_COUNT }, (_unused, position) => (
            <SkeletonBlock
              key={position}
              height={SKELETON_CARD_HEIGHT}
              shape="card"
            />
          ))}
        </SkeletonGroup>
      );
    }
    return (
      <FlashList
        data={listItems}
        renderItem={renderListItem}
        keyExtractor={(listItem) => listItem.key}
        getItemType={(listItem) => listItem.kind}
        extraData={unreadAtOpenIds}
        ItemSeparatorComponent={ListGap}
        ListHeaderComponent={
          <StaleDataBanner
            error={inboxQuery.isFetchNextPageError ? null : inboxQuery.error}
            dataUpdatedAt={inboxQuery.dataUpdatedAt}
            onRetryPress={() => void inboxQuery.refetch()}
          />
        }
        ListEmptyComponent={<EmptyState icon="bell" title={copy.s136.empty} />}
        ListFooterComponent={renderListFooter()}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        onRefresh={refresh}
        refreshing={isRefreshing}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      />
    );
  }

  return (
    <Screen isScrollable={false} contentStyle={fixedHeaderScreenStyle}>
      <HeaderBar
        title={copy.s136.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
        rightSlot={
          <TextLink
            label={copy.s136.settings}
            variant="body"
            align="right"
            onPress={destinations.openNotificationSettings}
          />
        }
      />
      {renderContent()}
    </Screen>
  );
}

function ListGap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  heading: { paddingTop: 8 },
  gap: { height: 10 },
  listContent: { paddingTop: 4, paddingBottom: 24 },
  footer: { alignItems: "center", gap: 4, paddingTop: 16 },
});
