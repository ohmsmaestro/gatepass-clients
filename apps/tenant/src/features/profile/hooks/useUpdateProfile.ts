import { AppError } from "@gatepass/api-client";
import {
  reloadAccount,
  useApiClient,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { afterAccountChanged } from "../../../data/invalidate";
import { type ProfileChanges, updateProfile } from "../api/profileApi";

/**
 * "Save changes" on Personal details (50): `PATCH /auth/me`. When the
 * profile changed elsewhere (`CONFLICT_STALE_VERSION`) the account is read
 * again and the same changes are sent once more; a second conflict is
 * thrown. The answer goes into the session at once, so every screen shows
 * the new details. Throws `PROFILE_FIELD_LOCKED` and `VALIDATION_FAILED`.
 */
export function useUpdateProfile() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (changes: ProfileChanges) => {
      try {
        return await updateProfile(apiClient, changes);
      } catch (thrownValue) {
        if (
          !(thrownValue instanceof AppError) ||
          thrownValue.code !== "CONFLICT_STALE_VERSION"
        ) {
          throw thrownValue;
        }
        await reloadAccount(apiClient);
        return updateProfile(apiClient, changes);
      }
    },
    onSuccess(user, changes) {
      analytics.track("profile_saved", {
        changed_photo: "photoFileId" in changes,
      });
      useSessionStore.getState().setUser(user);
      void afterAccountChanged(queryClient);
    },
  });
}
