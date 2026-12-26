import { signOut, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { noteSignOutSource } from "../../../lib/analytics";
import { unregisterPush } from "../../notifications/shared";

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
    mutationFn: async (options?: {
      forgetAccount?: boolean;
      /** Passes made offline that are lost with this sign-out (66). */
      queuedPasses?: number;
    }) => {
      noteSignOutSource(
        options?.forgetAccount === true ? "lock_screen" : "sheet",
        options?.queuedPasses,
      );
      await unregisterPush();
      return signOut({
        apiClient,
        queryClient,
        forgetAccount: options?.forgetAccount,
      });
    },
  });
}
