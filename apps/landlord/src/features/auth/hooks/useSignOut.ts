import { signOut, useApiClient } from "@gatepass/mobile-shell";
import { unregisterDevicePush } from "@gatepass/mobile-shell/native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useActiveLandlordProfileStore } from "../../../shared/bootstrap/activeLandlordProfile";
import { analytics } from "../../../shared/analytics/analytics";
import { clearThumbnailCache } from "../../../shared/uploads/thumbnailCache";

/**
 * Signs out and erases the session, whatever the network answers. Pushes
 * to this phone are stopped first, while the session still exists
 * (LND-112, LND-229): the phone drops its registration with the OS, which
 * invalidates the token, and the platform drops its copy with the session
 * (`POST /auth/logout`). Then tokens, the PIN verifier, every cached
 * answer, the persisted cache and the landlord choice are wiped. `forgetAccount` is the lock screen's
 * "Not you? Sign out": the remembered phone number and home go too.
 */
export function useSignOut() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    onMutate() {
      // Before the sign-out, which drops what analytics has not sent.
      analytics.track("lnd_sign_out_confirmed");
    },
    mutationFn: async (options?: { forgetAccount?: boolean }) => {
      await unregisterDevicePush();
      await signOut({
        apiClient,
        queryClient,
        forgetAccount: options?.forgetAccount,
      });
      useActiveLandlordProfileStore.getState().clear();
      // Cached profile photos and evidence thumbnails (LND-244).
      await clearThumbnailCache();
    },
  });
}
