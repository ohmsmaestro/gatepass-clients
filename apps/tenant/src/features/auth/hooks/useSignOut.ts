import { signOut, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";

/**
 * Signs out and erases the session. `forgetAccount` is the lock screen's
 * "Not you? Sign out": the remembered phone number and home go too.
 */
export function useSignOut() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (options?: { forgetAccount?: boolean }) =>
      signOut({
        apiClient,
        queryClient,
        forgetAccount: options?.forgetAccount,
      }),
  });
}
