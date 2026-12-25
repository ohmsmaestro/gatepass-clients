import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createContainer } from "unstated-next";
import { DESIGN_PREVIEW_SESSION, getCurrentSessionApi } from "@/api/auth";
import {
  ESTATE_ID_STORAGE_KEY,
  clearStoredSession,
  setSessionExpiredHandler,
} from "@/api/client";
import { IS_DESIGN_PREVIEW } from "@/api/design-preview";
import type {
  ConsoleArea,
  CurrentSession,
  EstateMembership,
} from "@/api/interfaces/auth";
import {
  DEFAULT_LANDING_PATH,
  SIGN_IN_PATH,
  isEmailedLinkPath,
  landingPathFrom,
  signInPathFor,
} from "@/utils/functions/navigation";
import { hasUnsavedChanges } from "@/utils/functions/unsaved-changes";

/**
 * Session states (estate SYSTEM_DESIGN section 3.2, reduced to what the
 * shell needs): the page boots by asking the platform who is signed in,
 * because the session lives in httpOnly cookies the page cannot read.
 */
export type SessionStatus = "booting" | "signedOut" | "ready";

/** Why a session that was `ready` ended. */
export type SessionEndReason = "signed-out" | "expired";

export { IS_DESIGN_PREVIEW };

function pickActiveMembership(
  session: CurrentSession | null,
): EstateMembership | null {
  const memberships = session?.memberships.estates ?? [];
  const storedEstateId = localStorage.getItem(ESTATE_ID_STORAGE_KEY);
  return (
    memberships.find((membership) => membership.estateId === storedEstateId) ??
    memberships[0] ??
    null
  );
}

/**
 * The signed-in and signed-out routers are separate and each one reads the
 * address bar when it mounts, so the address is set before the session
 * state changes: the next router then opens on the right page.
 */
function replaceAddress(path: string) {
  window.history.replaceState(null, "", path);
}

function useAuthState() {
  const [status, setStatus] = useState<SessionStatus>(
    IS_DESIGN_PREVIEW ? "ready" : "booting",
  );
  const [session, setSession] = useState<CurrentSession | null>(
    IS_DESIGN_PREVIEW ? DESIGN_PREVIEW_SESSION : null,
  );
  const statusReference = useRef(status);
  statusReference.current = status;
  /** The session has expired but an unsaved form is keeping the page open. */
  const [isSessionExpiryPending, setIsSessionExpiryPending] = useState(false);

  const membership = useMemo(() => pickActiveMembership(session), [session]);

  /**
   * Ends the session in this tab. With a reason (the session was `ready`)
   * the user is taken to sign-in: plainly after "Sign out", or with the
   * "You were signed out" banner and a way back after an expiry. Without a
   * reason, and on an emailed link, the address is kept, so the signed-out
   * router opens the page the address names.
   */
  const endSession = useCallback((reason?: SessionEndReason) => {
    setIsSessionExpiryPending(false);
    if (
      reason &&
      statusReference.current === "ready" &&
      !isEmailedLinkPath(window.location.pathname)
    ) {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      replaceAddress(
        reason === "expired"
          ? signInPathFor(currentPath, "expired")
          : SIGN_IN_PATH,
      );
    }
    clearStoredSession();
    setSession(null);
    setStatus("signedOut");
  }, []);

  /** Loads `/auth/me`. Returns false when there is no session. */
  const loadSession = useCallback(async (): Promise<boolean> => {
    const [currentSession, error] = await getCurrentSessionApi();
    if (error) {
      return false;
    }
    setSession(currentSession);
    setStatus("ready");
    return true;
  }, []);

  /** Re-reads the session, for example after a role change. */
  const refreshSession = useCallback(async () => {
    const hasSession = await loadSession();
    if (!hasSession) {
      endSession();
    }
  }, [loadSession, endSession]);

  /**
   * Called by the sign-in pages once the platform has set the cookies.
   * Opens the console on `landingPath` (a same-origin console path, or the
   * default landing page). Returns false when the session could not be read.
   */
  const login = useCallback(
    async (landingPath: string = DEFAULT_LANDING_PATH): Promise<boolean> => {
      const [currentSession, error] = await getCurrentSessionApi();
      if (error) {
        return false;
      }
      replaceAddress(landingPathFrom(landingPath));
      setSession(currentSession);
      setStatus("ready");
      return true;
    },
    [],
  );

  /** Called after `POST /auth/logout`; the session ends even if that failed. */
  const logout = useCallback(() => endSession("signed-out"), [endSession]);

  /**
   * Called after `POST /auth/logout` when a signed-in user opens an emailed
   * link: the session ends and the link's page opens in its place.
   */
  const logoutForEmailedLink = useCallback(() => endSession(), [endSession]);

  /**
   * The session can no longer be refreshed (or, later, the realtime
   * connection was closed for the same reason). The user goes to sign-in
   * and returns to this page afterwards; while a form holds unsaved values
   * the console asks first, because those values are not kept.
   */
  const expireSession = useCallback(() => {
    if (statusReference.current === "ready" && hasUnsavedChanges()) {
      setIsSessionExpiryPending(true);
      return;
    }
    endSession("expired");
  }, [endSession]);

  /** "Sign in" on the expiry warning: leave the page and its unsaved values. */
  const confirmSessionExpiry = useCallback(
    () => endSession("expired"),
    [endSession],
  );

  /** "Stay on this page" on the expiry warning, to copy what was typed. */
  const postponeSessionExpiry = useCallback(
    () => setIsSessionExpiryPending(false),
    [],
  );

  useEffect(() => {
    if (!IS_DESIGN_PREVIEW) {
      void refreshSession();
    }
  }, [refreshSession]);

  useEffect(() => {
    setSessionExpiredHandler(expireSession);
    return () => setSessionExpiredHandler(null);
  }, [expireSession]);

  useEffect(() => {
    if (membership) {
      localStorage.setItem(ESTATE_ID_STORAGE_KEY, membership.estateId);
    }
  }, [membership]);

  /** Area check for routes, navigation and actions. The backend still enforces every permission. */
  const can = useCallback(
    (area: ConsoleArea) => Boolean(membership?.areas.includes(area)),
    [membership],
  );

  const canAny = useCallback(
    (areas: readonly ConsoleArea[]) =>
      areas.length === 0 || areas.some((area) => can(area)),
    [can],
  );

  return {
    status,
    isAuthenticated: status === "ready",
    user: session?.user ?? null,
    membership,
    memberships: session?.memberships.estates ?? [],
    can,
    canAny,
    login,
    refreshSession,
    logout,
    logoutForEmailedLink,
    isSessionExpiryPending,
    expireSession,
    confirmSessionExpiry,
    postponeSessionExpiry,
  };
}

const AuthContext = createContainer(useAuthState);

export default AuthContext;
