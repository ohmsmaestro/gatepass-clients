import type { Schema } from "@gatepass/api-client";
import { reloadAccount, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { afterProfileSaved } from "../../../shared/api/invalidate";
import { useLandlordProfileId } from "../../../shared/api/landlordProfile";
import { analytics } from "../../../shared/analytics/analytics";

/** What 140 may change: the email and the photo. Leave out what stays. */
type ProfileChanges = Pick<
  Schema<"AuthUpdateMeRequest">,
  "email" | "photoFileId"
>;

/**
 * `PATCH /auth/me` with the changed fields only. Throws
 * `PROFILE_FIELD_LOCKED` (403) and `VALIDATION_FAILED` (422; `email`, or
 * `photoFileId` with the issue `FILE_NOT_USABLE`). After a save the
 * session is reloaded from `/auth/me`, so 137 shows the new values, and
 * the account summary is refetched.
 */
export function useProfileUpdate() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (profileChanges: ProfileChanges) => {
      const { data: updatedUser } = await apiClient.PATCH("/auth/me", {
        body: profileChanges,
      });
      if (!updatedUser) {
        throw new Error("The profile answer was empty.");
      }
      // The save stands even when the reload fails; the next start reloads.
      await reloadAccount(apiClient).catch(() => null);
      return updatedUser;
    },
    onSuccess(_updatedUser, profileChanges) {
      analytics.track("lnd_profile_saved", {
        // Which fields were sent: "email", "photo" or "email,photo".
        changed: [
          profileChanges.email === undefined ? null : "email",
          profileChanges.photoFileId === undefined ? null : "photo",
        ]
          .filter((changedField) => changedField !== null)
          .join(","),
      });
      if (landlordProfileId !== null) {
        void afterProfileSaved(queryClient, landlordProfileId);
      }
    },
  });
}
