import { signOut, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useActiveLandlordProfileStore } from "../../../shared/bootstrap/activeLandlordProfile";

/**
 * Signs out and erases the session, whatever the network answers: the
 * platform drops this phone's push token with the session (`POST
 * /auth/logout`), then tokens, the PIN verifier, every cached answer and
 * the landlord choice are wiped. `forgetAccount` is the lock screen's
 * "Not you? Sign out": the remembered phone number and home go too.
 */
export function useSignOut() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (options?: { forgetAccount?: boolean }) => {
      await signOut({
        apiClient,
        queryClient,
        forgetAccount: options?.forgetAccount,
      });
      useActiveLandlordProfileStore.getState().clear();
    },
  });
}
