import { useApiClient } from "@gatepass/mobile-shell";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { afterNotificationsChanged } from "../../../shared/api/invalidate";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

/**
 * `GET /landlord/notifications`: the inbox, newest first, cursor paged
 * (136). The next page is asked for with the `nextCursor` of the last one;
 * the page size is the platform's default.
 */
export function useNotificationInbox() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useInfiniteQuery({
    queryKey: queryKeys.notificationList(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const { data: inboxPage } = await apiClient.GET(
        "/landlord/notifications",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            query: pageParam === null ? {} : { cursor: pageParam },
          },
        },
      );
      if (!inboxPage) {
        throw new Error("The notifications answer was empty.");
      }
      return inboxPage;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? null,
  });
}

/**
 * `POST /landlord/notifications/read-all`, called once when the inbox
 * opens. The bell count of 111 is zeroed at once, before the answer; the
 * inbox and the count are then reloaded. The ids passed in are the
 * notifications that were unread at that moment: the request does not need
 * them, the screen reads them back from `variables` to keep their dots for
 * the visit. A failure is silent: the count is reloaded and says the truth.
 */
export function useMarkAllNotificationsRead() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (unreadNotificationIds: readonly string[]) => {
      await apiClient.POST("/landlord/notifications/read-all", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      return unreadNotificationIds;
    },
    onMutate() {
      if (landlordProfileId !== null) {
        queryClient.setQueryData<number>(
          queryKeys.notificationsUnread(landlordProfileId),
          0,
        );
      }
    },
    onSettled() {
      if (landlordProfileId !== null) {
        void afterNotificationsChanged(queryClient, landlordProfileId);
      }
    },
  });
}
