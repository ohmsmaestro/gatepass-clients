import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createContainer } from "unstated-next";
import { DESIGN_PREVIEW_SESSION, getCurrentSessionApi } from "@/api/auth";
import {
  ESTATE_ID_STORAGE_KEY,
  clearStoredSession,
  setAccessDeniedHandler,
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
import { OVERVIEW_PATH } from "@/utils/functions/setup";
import { setAnalyticsSession, track } from "@/utils/functions/track";
import { hasUnsavedChanges } from "@/utils/functions/unsaved-changes";
import { clearRecentResults } from "@/utils/functions/search";

/**
 * Session states (estate SYSTEM_DESIGN section 3.2): the page boots by
 * asking the platform who is signed in, because the session lives in
 * httpOnly cookies the page cannot read.
 *
 * - `booting`: `GET /auth/me` has not answered; the full-page loader.
 * - `signedOut`: no session; the signed-out router.
 * - `secondStep`: the password was accepted on a computer that is not
 *   trusted and the code page is open; still the signed-out router.
 * - `ready`: user, active membership and areas are in memory.
 * - `switchingEstate`: another estate was chosen; the console is taken
 *   down behind the loader and comes back in that estate.
 *
 * The diagram's `Refreshing` and `Expired` are not states here: the
 * refresh is single-flight inside the HTTP client and invisible to the
 * page, and an expiry goes straight to `signedOut` with the reason in the
 * address (`/sign-in?reason=expired&next=…`).
 */
export type SessionStatus =
  "booting" | "signedOut" | "secondStep" | "ready" | "switchingEstate";

/** An access refusal re-reads the session at most this often. */
const ACCESS_DENIED_REFRESH_GAP_MILLISECONDS = 10_000;

/** Why a session that was `ready` ended. */
export type SessionEndReason = "signed-out" | "expired";

export { IS_DESIGN_PREVIEW };

/** Read through a function so the answer is not narrowed by an earlier read. */
function isSwitchingEstate(statusReference: { current: SessionStatus }) {
  return statusReference.current === "switchingEstate";
}

function pickActiveMembership(
  session: CurrentSession | null,
  preferredEstateId: string | null,
): EstateMembership | null {
  const memberships = session?.memberships.estates ?? [];
  return (
    memberships.find(
      (membership) => membership.estateId === preferredEstateId,
    ) ??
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
  const sessionReference = useRef(session);
  sessionReference.current = session;
  /** The session has expired but an unsaved form is keeping the page open. */
  const [isSessionExpiryPending, setIsSessionExpiryPending] = useState(false);

  /** The estate the user chose; the first membership when it is not theirs. */
  const [preferredEstateId, setPreferredEstateId] = useState<string | null>(
    () => localStorage.getItem(ESTATE_ID_STORAGE_KEY),
  );
  const lastAccessDeniedRefresh = useRef(0);

  const membership = useMemo(
    () => pickActiveMembership(session, preferredEstateId),
    [session, preferredEstateId],
  );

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
    clearRecentResults();
    setPreferredEstateId(null);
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

  /**
   * Names the estate the console should open in: the estate of an emailed
   * invite or approval link. Only the id is kept (`gp.estateId`). It takes
   * effect when the session holds a membership of that estate; otherwise
   * the first membership is used, as always.
   */
  const preferEstate = useCallback((estateId: string) => {
    localStorage.setItem(ESTATE_ID_STORAGE_KEY, estateId);
    setPreferredEstateId(estateId);
  }, []);

  /**
   * Re-reads `/auth/me` without ending the session when that fails: used
   * after `403 ACCESS_DENIED`, because a manager may have changed this
   * member's role and the areas in memory are then out of date.
   */
  const refreshAfterAccessDenied = useCallback(() => {
    const now = Date.now();
    if (
      statusReference.current !== "ready" ||
      now - lastAccessDeniedRefresh.current <
        ACCESS_DENIED_REFRESH_GAP_MILLISECONDS
    ) {
      return;
    }
    lastAccessDeniedRefresh.current = now;
    void loadSession();
  }, [loadSession]);

  /**
   * Opens the console in another estate the user belongs to (EST-048).
   * The console is taken down behind the loader, so every page, cache
   * entry and realtime stream of the estate before it goes with it, and
   * comes back on the overview of the chosen estate with a fresh
   * `/auth/me`. Asks first when a form holds unsaved values.
   */
  const switchEstate = useCallback(
    async (estateId: string): Promise<boolean> => {
      const currentMemberships = sessionReference.current?.memberships.estates;
      const isMember = currentMemberships?.some(
        (estateMembership) => estateMembership.estateId === estateId,
      );
      if (statusReference.current !== "ready" || !isMember) {
        return false;
      }
      if (
        hasUnsavedChanges() &&
        !window.confirm("Leave without saving? Your changes will be lost.")
      ) {
        return false;
      }
      setStatus("switchingEstate");
      localStorage.setItem(ESTATE_ID_STORAGE_KEY, estateId);
      setPreferredEstateId(estateId);
      replaceAddress(OVERVIEW_PATH);
      track("estate_switched");
      const [currentSession, error] = await getCurrentSessionApi();
      if (!isSwitchingEstate(statusReference)) {
        // The session ended meanwhile (expired, signed out in another tab).
        return false;
      }
      if (!error) {
        setSession(currentSession);
      }
      // When `/auth/me` could not be read the memberships in memory still
      // hold the estate, so the console opens in it all the same.
      setStatus("ready");
      return true;
    },
    [],
  );

  /** The code page opened: `signedOut` → `secondStep`. */
  const beginSecondStep = useCallback(() => {
    setStatus((currentStatus) =>
      currentStatus === "signedOut" ? "secondStep" : currentStatus,
    );
  }, []);

  /** The code page closed without a session: `secondStep` → `signedOut`. */
  const endSecondStep = useCallback(() => {
    setStatus((currentStatus) =>
      currentStatus === "secondStep" ? "signedOut" : currentStatus,
    );
  }, []);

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
    setAccessDeniedHandler(refreshAfterAccessDenied);
    return () => setAccessDeniedHandler(null);
  }, [refreshAfterAccessDenied]);

  const analyticsUserId = session?.user.id;
  const analyticsEstateId = membership?.estateId;
  const analyticsRole = membership?.role;
  useEffect(() => {
    void setAnalyticsSession(
      analyticsUserId && analyticsEstateId && analyticsRole
        ? {
            userId: analyticsUserId,
            estateId: analyticsEstateId,
            role: analyticsRole,
          }
        : null,
    );
  }, [analyticsUserId, analyticsEstateId, analyticsRole]);

  // A layout effect, so the estate id is stored before any page or
  // provider below makes its first request: those run in passive effects,
  // which start with the children, and a request made before the id is
  // stored goes out without `X-Estate-Id` and is refused (422).
  useLayoutEffect(() => {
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
    preferEstate,
    refreshSession,
    /** The names of EST-005 for the same calls. */
    refreshMe: refreshSession,
    signOut: logout,
    switchEstate,
    beginSecondStep,
    endSecondStep,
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
