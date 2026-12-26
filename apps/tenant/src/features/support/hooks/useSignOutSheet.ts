import { endSessionLocally } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { noteSignOutSource } from "../../../lib/analytics";
import { useIsOnline } from "../../../lib/connectivity";
import { useSignOut } from "../../auth/shared";
import { unregisterPush } from "../../notifications/shared";

/**
 * "Sign out" on the sheet (66). Online, the platform is told first
 * (`POST /auth/logout`, which drops this phone's session and push token),
 * then everything on the phone is erased: the session, the PIN verifier,
 * the pass-signing key, the offline pass queue and every cached answer.
 * Offline, the phone is wiped at once without waiting for the platform:
 * the phone drops its push registration with the OS, and the refresh
 * token is set aside so the platform's copy of the session is ended on
 * the next start with a connection (`sendPendingSessionRevocation`,
 * mounted by App.tsx). `queuedPasses` is how many passes made offline
 * are lost with the sign-out, for the `signed_out` event.
 */
export function useSignOutSheet(queuedPasses = 0) {
  const isOnline = useIsOnline();
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const wipeOffline = useMutation({
    mutationFn: async () => {
      noteSignOutSource("sheet", queuedPasses);
      await unregisterPush();
      await endSessionLocally({ revokeLater: true });
      queryClient.clear();
    },
  });

  return {
    isSigningOut: signOut.isPending || wipeOffline.isPending,
    signOut() {
      if (isOnline) {
        signOut.mutate({ queuedPasses });
      } else {
        wipeOffline.mutate();
      }
    },
  };
}
