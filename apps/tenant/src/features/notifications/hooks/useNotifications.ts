import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { afterNotificationsChanged } from "../../../data/invalidate";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  type NotificationPage,
  fetchNotificationPage,
  markAllNotificationsRead,
  markNotificationRead,
} from "../api/notificationsApi";
import { type InboxTab, categoryForTab } from "../model/notificationView";

/** One tab of the inbox: `GET /tenant/notifications?category=`, 25 per page. */
export function useNotifications(tab: InboxTab) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const category = categoryForTab(tab);
  return useInfiniteQuery({
    queryKey: queryKeys.notifications(activeTenancyId ?? "", tab),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.notifications,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      fetchNotificationPage(apiClient, category, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

type CachedInbox = InfiniteData<NotificationPage, string | undefined>;
type InboxSnapshot = [readonly unknown[], CachedInbox | undefined][];

/**
 * Marks notifications read in every cached tab at once, before the
 * platform answers. `notificationId` left out marks all of them. Returns
 * what the tabs held, to put back if the request fails.
 */
async function markReadInCache(
  queryClient: QueryClient,
  tenancyId: string,
  notificationId?: string,
): Promise<InboxSnapshot> {
  const listsKey = queryKeys.notificationLists(tenancyId);
  await queryClient.cancelQueries({ queryKey: listsKey });
  const snapshot = queryClient.getQueriesData<CachedInbox>({
    queryKey: listsKey,
  });
  const readAt = new Date().toISOString();
  queryClient.setQueriesData<CachedInbox>({ queryKey: listsKey }, (inbox) => {
    if (inbox === undefined) {
      return inbox;
    }
    return {
      ...inbox,
      pages: inbox.pages.map((page) => {
        let newlyRead = 0;
        const items = page.items.map((notification) => {
          const isTarget =
            notificationId === undefined || notification.id === notificationId;
          if (!isTarget || notification.readAt !== null) {
            return notification;
          }
          newlyRead += 1;
          return { ...notification, readAt };
        });
        return {
          ...page,
          items,
          unread:
            notificationId === undefined
              ? 0
              : Math.max(0, page.unread - newlyRead),
        };
      }),
    };
  });
  return snapshot;
}

function restoreInbox(queryClient: QueryClient, snapshot: InboxSnapshot) {
  for (const [queryKey, inbox] of snapshot) {
    queryClient.setQueryData(queryKey, inbox);
  }
}

/**
 * Opening a card marks it read: `POST /tenant/notifications/{id}/read`.
 * Optimistic (a wrong guess is harmless); Home's bell is refreshed after.
 */
export function useMarkNotificationRead() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) =>
      markNotificationRead(apiClient, notificationId),
    async onMutate(notificationId) {
      const tenancyId = useSessionStore.getState().activeTenancyId ?? "";
      const snapshot = await markReadInCache(
        queryClient,
        tenancyId,
        notificationId,
      );
      return { tenancyId, snapshot };
    },
    onError(_error, _notificationId, context) {
      if (context) {
        restoreInbox(queryClient, context.snapshot);
      }
    },
    onSettled(_data, _error, _notificationId, context) {
      if (context) {
        void afterNotificationsChanged(queryClient, context.tenancyId);
      }
    },
  });
}

/** "Mark all read": `POST /tenant/notifications/read-all`, optimistic. */
export function useMarkAllNotificationsRead() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const answer = await markAllNotificationsRead(apiClient);
      analytics.track("notifications_marked_read");
      return answer;
    },
    async onMutate() {
      const tenancyId = useSessionStore.getState().activeTenancyId ?? "";
      const snapshot = await markReadInCache(queryClient, tenancyId);
      return { tenancyId, snapshot };
    },
    onError(_error, _variables, context) {
      if (context) {
        restoreInbox(queryClient, context.snapshot);
      }
    },
    onSettled(_data, _error, _variables, context) {
      if (context) {
        void afterNotificationsChanged(queryClient, context.tenancyId);
      }
    },
  });
}
