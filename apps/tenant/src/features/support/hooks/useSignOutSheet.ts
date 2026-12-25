import { endSessionLocally } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useIsOnline } from "../../../lib/connectivity";
import { useSignOut } from "../../auth";
import { unregisterPush } from "../../notifications";

/**
 * "Sign out" on the sheet (66). Online, the platform is told first
 * (`POST /auth/logout`, which drops this phone's session and push token),
 * then everything on the phone is erased: the session, the PIN verifier,
 * the pass-signing key, the offline pass queue and every cached answer.
 * Offline, the phone is wiped at once without waiting for the platform:
 * the phone drops its push registration with the OS, and the refresh
 * token is set aside so the platform's copy of the session is ended on
 * the next start with a connection (`sendPendingSessionRevocation`,
 * mounted by App.tsx).
 */
export function useSignOutSheet() {
  const isOnline = useIsOnline();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const wipeOffline = useMutation({
    mutationFn: async () => {
      await unregisterPush();
      await endSessionLocally({ revokeLater: true });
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
