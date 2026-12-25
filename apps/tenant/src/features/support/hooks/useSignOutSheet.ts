import { endSessionLocally } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useIsOnline } from "../../../lib/connectivity";
import { useSignOut } from "../../auth";

/**
 * "Sign out" on the sheet (66). Online, the platform is told first
 * (`POST /auth/logout`, which drops this phone's session and push token),
 * then everything on the phone is erased: the session, the PIN verifier,
 * the pass-signing key, the offline pass queue and every cached answer.
 * Offline, the phone is wiped at once without waiting for the platform.
 */
export function useSignOutSheet() {
  const isOnline = useIsOnline();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const wipeOffline = useMutation({
    mutationFn: async () => {
      await endSessionLocally();
      queryClient.clear();
    },
  });

  return {
    isSigningOut: signOut.isPending || wipeOffline.isPending,
    signOut() {
      if (isOnline) {
        signOut.mutate(undefined);
      } else {
        wipeOffline.mutate();
      }
    },
  };
}
