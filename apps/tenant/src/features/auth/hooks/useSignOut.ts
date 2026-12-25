import { signOut, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { unregisterPush } from "../../notifications/push/pushRegistration";

/**
 * Signs out and erases the session. `forgetAccount` is the lock screen's
 * "Not you? Sign out": the remembered phone number and home go too.
 *
 * Pushes to this phone are stopped first, while the session still exists
 * (TEN-113): the phone drops its registration with the OS, then
 * `POST /auth/logout` ends the session and the platform's copy of the token.
 */
export function useSignOut() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (options?: { forgetAccount?: boolean }) => {
      await unregisterPush();
      return signOut({
        apiClient,
        queryClient,
        forgetAccount: options?.forgetAccount,
      });
    },
  });
}
