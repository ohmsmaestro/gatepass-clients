import type { AppError } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toAppError } from "../../../shared/api/errors";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import type { NotificationPreferences } from "../model/notificationPreferences";

/** `GET /landlord/notification-preferences`: the events × channels matrix (143). */
export function useNotificationPreferences() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.notificationPreferences(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    queryFn: async () => {
      const { data: preferences } = await apiClient.GET(
        "/landlord/notification-preferences",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
        },
      );
      if (!preferences) {
        throw new Error("The notification preferences answer was empty.");
      }
      return preferences;
    },
  });
}

const SAVE_PREFERENCES_MUTATION_KEY = ["notification-preferences", "save"];

/**
 * `PUT /landlord/notification-preferences` with the whole matrix, once per
 * switch. The switch moves at once: the matrix is written to the cache
 * before the request and put back when it fails (`PREFERENCE_LOCKED`, no
 * connection, anything else); the screen shows the toast. When switches
 * are flipped faster than the answers arrive, only the last answer is
 * kept and the matrix is reloaded after a failure, so the screen ends on
 * what the platform holds. `onSaveFailed` runs for every failed save, also
 * one that a later switch has overtaken.
 */
export function useSaveNotificationPreferences(
  onSaveFailed: (error: AppError) => void,
) {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  const preferencesKey = queryKeys.notificationPreferences(
    landlordProfileId ?? "",
  );
  const isLastSaveRunning = () =>
    queryClient.isMutating({ mutationKey: SAVE_PREFERENCES_MUTATION_KEY }) <= 1;
  return useMutation({
    mutationKey: SAVE_PREFERENCES_MUTATION_KEY,
    retry: false,
    mutationFn: async (nextPreferences: NotificationPreferences) => {
      const { data: savedPreferences } = await apiClient.PUT(
        "/landlord/notification-preferences",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
          body: nextPreferences,
        },
      );
      if (!savedPreferences) {
        throw new Error("The notification preferences answer was empty.");
      }
      return savedPreferences;
    },
    async onMutate(nextPreferences) {
      await queryClient.cancelQueries({ queryKey: preferencesKey });
      const previousPreferences =
        queryClient.getQueryData<NotificationPreferences>(preferencesKey);
      queryClient.setQueryData(preferencesKey, nextPreferences);
      return { previousPreferences };
    },
    onSuccess(savedPreferences) {
      if (isLastSaveRunning()) {
        queryClient.setQueryData(preferencesKey, savedPreferences);
      }
    },
    onError(thrownValue, _nextPreferences, context) {
      if (context?.previousPreferences !== undefined) {
        queryClient.setQueryData(preferencesKey, context.previousPreferences);
      }
      void queryClient.invalidateQueries({ queryKey: preferencesKey });
      onSaveFailed(toAppError(thrownValue));
    },
  });
}
