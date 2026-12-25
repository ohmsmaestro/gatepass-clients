import type { Schema } from "@gatepass/api-client";
import { create } from "zustand";
import { type SecureStorage, secureStorage } from "../storage/secure-storage";

/**
 * Session state machine shared by the mobile apps.
 *
 * - `booting`: reading the stored refresh token.
 * - `signedOut`: no session.
 * - `onboarding`: signed in, but the app still needs a PIN, a consent or a
 *   linked home before it can show the main app.
 * - `signedIn`: ready.
 *
 * The access token lives in memory only; the refresh token lives in the
 * secure store. The account snapshot (user, memberships, whether a PIN is
 * set) is the last `/auth/me` answer, kept so the app can start offline.
 */
export type SessionStatus = "booting" | "signedOut" | "onboarding" | "signedIn";

export type SessionUser = Schema<"AuthUser">;
export type SessionMemberships = Schema<"AuthMemberships">;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

/** What the platform says about the signed-in account. */
export interface SessionAccount {
  user: SessionUser;
  memberships: SessionMemberships;
  pinSet: boolean;
}

/** Why the app is showing the sign-in screen without being asked to. */
export type SignedOutNotice = "sessionExpired";

interface SessionState {
  status: SessionStatus;
  user: SessionUser | null;
  memberships: SessionMemberships | null;
  pinSet: boolean;
  accessToken: string | null;
  /** The home every `/tenant/**` call acts in (`X-Tenancy-Id`). */
  activeTenancyId: string | null;
  signedOutNotice: SignedOutNotice | null;
}

interface SessionActions {
  /** Reads the stored refresh token; resolves the next status. */
  restore: () => Promise<SessionStatus>;
  /** Stores the tokens of a completed sign-in. */
  startSession: (
    tokens: SessionTokens,
    options?: { needsOnboarding?: boolean },
  ) => Promise<void>;
  /** Replaces the tokens after a refresh. */
  replaceTokens: (tokens: SessionTokens) => Promise<void>;
  setUser: (user: SessionUser) => void;
  /** Stores the latest `/auth/me` answer and keeps a copy for offline starts. */
  setAccount: (account: SessionAccount) => Promise<void>;
  setMemberships: (memberships: SessionMemberships) => Promise<void>;
  setPinSet: (pinSet: boolean) => Promise<void>;
  setActiveTenancyId: (tenancyId: string | null) => void;
  /** Moves between `onboarding` and `signedIn` once a session exists. */
  setNeedsOnboarding: (needsOnboarding: boolean) => void;
  completeOnboarding: () => void;
  readRefreshToken: () => Promise<string | null>;
  /** The account snapshot of the last successful `/auth/me`, if any. */
  readStoredAccount: () => Promise<SessionAccount | null>;
  clearSignedOutNotice: () => void;
  /** Clears memory and the secure store. */
  endSession: (options?: { notice?: SignedOutNotice }) => Promise<void>;
}

export type SessionStore = SessionState & SessionActions;

const SIGNED_OUT_STATE: SessionState = {
  status: "signedOut",
  user: null,
  memberships: null,
  pinSet: false,
  accessToken: null,
  activeTenancyId: null,
  signedOutNotice: null,
};

function parseStoredAccount(storedText: string | null): SessionAccount | null {
  if (storedText === null) {
    return null;
  }
  try {
    const storedValue = JSON.parse(storedText) as Partial<SessionAccount>;
    if (
      typeof storedValue.user !== "object" ||
      storedValue.user === null ||
      typeof storedValue.memberships !== "object" ||
      storedValue.memberships === null
    ) {
      return null;
    }
    return {
      user: storedValue.user,
      memberships: storedValue.memberships,
      pinSet: storedValue.pinSet === true,
    };
  } catch {
    return null;
  }
}

/**
 * The home the app acts in when none was chosen: the first active tenancy,
 * else the first active household membership.
 */
export function defaultActiveTenancyId(
  memberships: SessionMemberships,
): string | null {
  const activeTenancy = memberships.tenancies.find(
    (tenancy) => tenancy.status === "ACTIVE" || tenancy.status === "ENDING",
  );
  if (activeTenancy) {
    return activeTenancy.tenancyId;
  }
  const activeHousehold = memberships.householdOf.find(
    (household) => household.status === "ACTIVE",
  );
  return activeHousehold?.tenancyId ?? null;
}

export function createSessionStore(storage: SecureStorage = secureStorage) {
  return create<SessionStore>()((setState, getState) => {
    function persistAccount(): Promise<void> {
      const { user, memberships, pinSet } = getState();
      if (user === null || memberships === null) {
        return Promise.resolve();
      }
      const account: SessionAccount = { user, memberships, pinSet };
      return storage.write("sessionSnapshot", JSON.stringify(account));
    }

    function keepActiveTenancy(memberships: SessionMemberships): string | null {
      const currentTenancyId = getState().activeTenancyId;
      const isStillMember =
        currentTenancyId !== null &&
        (memberships.tenancies.some(
          (tenancy) =>
            tenancy.tenancyId === currentTenancyId &&
            tenancy.status !== "INVITED",
        ) ||
          // A removed member keeps the row (status REMOVED) but has left the
          // home: the platform refuses that tenancy from then on.
          memberships.householdOf.some(
            (household) =>
              household.tenancyId === currentTenancyId &&
              household.status !== "REMOVED",
          ));
      return isStillMember
        ? currentTenancyId
        : defaultActiveTenancyId(memberships);
    }

    return {
      ...SIGNED_OUT_STATE,
      status: "booting",

      async restore() {
        const storedRefreshToken = await storage.read("refreshToken");
        if (storedRefreshToken === null) {
          setState({
            ...SIGNED_OUT_STATE,
            signedOutNotice: getState().signedOutNotice,
          });
          return "signedOut";
        }
        // A refresh token exists. The app's bootstrap exchanges it for an
        // access token and loads `/auth/me` before leaving `booting`.
        return getState().status;
      },

      async startSession(tokens, options) {
        await storage.write("refreshToken", tokens.refreshToken);
        setState({
          status: options?.needsOnboarding ? "onboarding" : "signedIn",
          accessToken: tokens.accessToken,
          signedOutNotice: null,
        });
      },

      async replaceTokens(tokens) {
        await storage.write("refreshToken", tokens.refreshToken);
        setState({ accessToken: tokens.accessToken });
      },

      setUser(user) {
        setState({ user });
        void persistAccount();
      },

      setAccount(account) {
        setState({
          user: account.user,
          memberships: account.memberships,
          pinSet: account.pinSet,
          activeTenancyId: keepActiveTenancy(account.memberships),
        });
        return persistAccount();
      },

      setMemberships(memberships) {
        setState({
          memberships,
          activeTenancyId: keepActiveTenancy(memberships),
        });
        return persistAccount();
      },

      setPinSet(pinSet) {
        setState({ pinSet });
        return persistAccount();
      },

      setActiveTenancyId(tenancyId) {
        setState({ activeTenancyId: tenancyId });
      },

      setNeedsOnboarding(needsOnboarding) {
        const currentStatus = getState().status;
        if (currentStatus === "signedOut") {
          return;
        }
        setState({ status: needsOnboarding ? "onboarding" : "signedIn" });
      },

      completeOnboarding() {
        if (getState().status === "onboarding") {
          setState({ status: "signedIn" });
        }
      },

      readRefreshToken() {
        return storage.read("refreshToken");
      },

      async readStoredAccount() {
        return parseStoredAccount(await storage.read("sessionSnapshot"));
      },

      clearSignedOutNotice() {
        setState({ signedOutNotice: null });
      },

      async endSession(options) {
        await storage.clear();
        setState({
          ...SIGNED_OUT_STATE,
          signedOutNotice: options?.notice ?? null,
        });
      },
    };
  });
}

/** The app-wide session store. */
export const useSessionStore = createSessionStore();
