/** not designed: a signed-in user opened an emailed set-password or reset link. */
import { useEffect, useRef } from "react";
import { logoutApi } from "@/api/auth";
import { useRequest } from "@/components/hooks/use-request";
import { Loader } from "@/components/ui/loader";
import AuthContext from "@/context/auth-context";

/**
 * Signed-in guard for `/welcome/:token` and `/reset-password/:token`. The
 * link belongs to whoever received the email, who may not be the person
 * signed in on this computer, so the current session is signed out and the
 * link's own page then opens at the same address.
 */
const EmailedLinkSignOut = () => {
  const { logoutForEmailedLink } = AuthContext.useContainer();
  const logoutRequest = useRequest(logoutApi);
  const hasStartedSignOut = useRef(false);

  useEffect(() => {
    if (hasStartedSignOut.current) {
      return;
    }
    hasStartedSignOut.current = true;

    async function signOutThenOpenLink() {
      // The session ends in this tab even when the request fails.
      await logoutRequest.makeRequest(undefined);
      logoutForEmailedLink();
    }
    void signOutThenOpenLink();
    // Runs once, when the link is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-paper">
      <Loader message="Opening your link…" />
    </div>
  );
};

export default EmailedLinkSignOut;
