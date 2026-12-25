import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  type NotificationPreferences,
  fetchNotificationPreferences,
  saveNotificationPreferences,
} from "../api/notificationPreferencesApi";

/** `GET /tenant/notification-preferences` for the active home (57, and the WhatsApp switch on 48). */
export function useNotificationPreferences() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.notificationPreferences(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.notificationPreferences,
    queryFn: () => fetchNotificationPreferences(apiClient),
  });
}

/**
 * Saves a changed matrix at once: `PUT /tenant/notification-preferences`.
 * Optimistic (a wrong guess is harmless): the switch moves first and
 * returns to where it was when the platform refuses (`PREFERENCE_LOCKED`
 * included); the caller shows the toast from `onError`.
 */
export function useSaveNotificationPreferences() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (preferences: NotificationPreferences) =>
      saveNotificationPreferences(apiClient, preferences),
    onMutate(preferences) {
      const tenancyId = useSessionStore.getState().activeTenancyId ?? "";
      const preferencesKey = queryKeys.notificationPreferences(tenancyId);
      const previousPreferences =
        queryClient.getQueryData<NotificationPreferences>(preferencesKey);
      queryClient.setQueryData(preferencesKey, preferences);
      return { preferencesKey, previousPreferences };
    },
    onError(_error, _preferences, context) {
      if (context) {
        queryClient.setQueryData(
          context.preferencesKey,
          context.previousPreferences,
        );
      }
    },
    onSuccess(savedPreferences, _preferences, context) {
      queryClient.setQueryData(context.preferencesKey, savedPreferences);
    },
  });
}
