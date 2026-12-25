import {
  type GatepassApiClient,
  type Schema,
  AppError,
  createGatepassApiClient,
} from "@gatepass/api-client";
import type { QueryClient } from "@tanstack/react-query";
import {
  readStoredPinAttemptCount,
  useAppLockStore,
} from "../app-lock/app-lock-store";
import { useDevicePreferencesStore } from "../storage/device-preferences";
import {
  type SessionAccount,
  type SessionStatus,
  useSessionStore,
} from "./session-store";

/** Refresh-token answers that mean the session cannot be renewed. */
const REFRESH_REJECTED_CODES: ReadonlySet<string> = new Set([
  "AUTH_REFRESH_INVALID",
  "AUTH_REFRESH_REUSED",
  "AUTH_REQUIRED",
]);

/** Start-up waits this long for the platform before using the stored account. */
const RESTORE_TIMEOUT_MILLISECONDS = 5_000;

/**
 * Decides whether a signed-in account still has set-up steps before the main
 * app (create a PIN, review a tenancy invite, …). Each app supplies its own.
 */
export type OnboardingPolicy = (
  account: SessionAccount,
) => boolean | Promise<boolean>;

interface SessionRefresherOptions {
  /** API origin with the version prefix. */
  baseUrl: string;
  /** `X-Client` value: `tenant-app` or `landlord-app`. */
  clientName: string;
  /** Called after the platform rejects the refresh token. */
  onSessionEnded?: () => void;
}

/**
 * Builds the `refreshAccessToken` function for `ApiProvider`.
 *
 * It exchanges the stored refresh token for a new pair (the refresh token
 * rotates on every use). When the platform rejects the token the local
 * session is wiped and `null` is returned; a transport failure is thrown, so
 * being offline never signs the user out.
 */
export function createSessionRefresher({
  baseUrl,
  clientName,
  onSessionEnded,
}: SessionRefresherOptions): () => Promise<string | null> {
  // A bare client: no bearer token and no refresh-on-401 of its own.
  const refreshClient = createGatepassApiClient({
    baseUrl,
    getDefaultHeaders: () => ({ "X-Client": clientName }),
  });

  return async function refreshAccessToken() {
    const session = useSessionStore.getState();
    const refreshToken = await session.readRefreshToken();
    if (refreshToken === null) {
      return null;
    }
    try {
      const { data: tokenPair } = await refreshClient.POST(
        "/auth/token/refresh",
        { body: { refreshToken } },
      );
      if (!tokenPair) {
        return null;
      }
      await session.replaceTokens(tokenPair);
      return tokenPair.accessToken;
    } catch (thrownValue) {
      if (
        thrownValue instanceof AppError &&
        REFRESH_REJECTED_CODES.has(thrownValue.code)
      ) {
        await endSessionLocally({ notice: "sessionExpired" });
        onSessionEnded?.();
        return null;
      }
      throw thrownValue;
    }
  };
}

/** Clears the session, the lock state and nothing on the platform. */
export async function endSessionLocally(options?: {
  notice?: "sessionExpired";
}): Promise<void> {
  useAppLockStore.getState().send({ type: "sessionEnded" });
  await useSessionStore.getState().endSession(options);
}

function rejectAfter(timeoutMilliseconds: number): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(
      () =>
        reject(
          new AppError({
            code: "NETWORK_ERROR",
            message: "The request took too long.",
          }),
        ),
      timeoutMilliseconds,
    );
  });
}

function homeLabelOf(account: SessionAccount): string | null {
  const activeTenancyId = useSessionStore.getState().activeTenancyId;
  const tenancy =
    account.memberships.tenancies.find(
      (membership) => membership.tenancyId === activeTenancyId,
    ) ?? account.memberships.tenancies[0];
  if (tenancy) {
    return `${tenancy.unitLabel}, ${tenancy.estateName}`;
  }
  const household = account.memberships.householdOf[0];
  return household ? `${household.unitLabel}, ${household.estateName}` : null;
}

async function rememberAccount(account: SessionAccount): Promise<void> {
  const preferences = useDevicePreferencesStore.getState();
  await preferences.update({
    firstLaunchDone: true,
    rememberedPhone: account.user.phone ?? preferences.rememberedPhone,
    lastHomeLabel: homeLabelOf(account) ?? preferences.lastHomeLabel,
  });
}

interface RestoreSessionOptions {
  apiClient: GatepassApiClient;
  /** The function built by `createSessionRefresher`. */
  refreshAccessToken: () => Promise<string | null>;
  needsOnboarding: OnboardingPolicy;
  /**
   * Resolves when the splash screen has been up long enough; the status is
   * not changed before that, so the splash never flashes by.
   */
  minimumVisible?: Promise<void>;
}

/**
 * Start-up (the splash screen): reads the stored refresh token, renews the
 * access token and loads `/auth/me`. Leaves `booting` with the right status
 * and locks the app when a PIN is set.
 *
 * Offline, or when the platform takes longer than five seconds, the stored
 * account is used instead: a network failure never signs the user out.
 */
export async function restoreSession({
  apiClient,
  refreshAccessToken,
  needsOnboarding,
  minimumVisible,
}: RestoreSessionOptions): Promise<SessionStatus> {
  const session = useSessionStore.getState();
  await useDevicePreferencesStore.getState().hydrate();

  if ((await session.readRefreshToken()) === null) {
    await minimumVisible;
    return session.restore();
  }

  const storedAccount = await session.readStoredAccount();
  if (storedAccount !== null) {
    await session.setAccount(storedAccount);
  }

  let account = storedAccount;
  try {
    account = await Promise.race([
      (async () => {
        const accessToken = await refreshAccessToken();
        if (accessToken === null) {
          return null;
        }
        const { data: currentAccount } = await apiClient.GET("/auth/me");
        return currentAccount ?? storedAccount;
      })(),
      rejectAfter(RESTORE_TIMEOUT_MILLISECONDS),
    ]);
  } catch {
    // Offline, slow or a server fault: carry on with the stored account.
    // A rejected refresh token does not throw; it ends the session, which
    // the check below picks up.
  }

  await minimumVisible;
  if (useSessionStore.getState().status === "signedOut") {
    // The refresh token was rejected while restoring.
    return "signedOut";
  }
  if (account === null) {
    // A refresh token without an account snapshot cannot be shown offline.
    await endSessionLocally({ notice: "sessionExpired" });
    return "signedOut";
  }

  await useSessionStore.getState().setAccount(account);
  const sendLockEvent = useAppLockStore.getState().send;
  sendLockEvent({ type: "sessionStarted", hasPin: account.pinSet });
  if (account.pinSet) {
    // A cold start always locks.
    sendLockEvent({
      type: "appLaunchedWithSession",
      failedPinAttempts: await readStoredPinAttemptCount(),
    });
  }
  // The policy may ask the platform (the landlord app does); the access
  // token and the account are in the store by now.
  const nextStatus: SessionStatus = (await needsOnboarding(account))
    ? "onboarding"
    : "signedIn";
  useSessionStore.getState().setNeedsOnboarding(nextStatus === "onboarding");
  return nextStatus;
}

interface EstablishSessionOptions {
  apiClient: GatepassApiClient;
  /** The answer of login, new-device verification or sign-up. */
  authSession: Schema<"AuthSession">;
  /**
   * Whether a PIN exists, when the caller already knows (a brand-new account
   * has none). Otherwise `/auth/me` is asked.
   */
  pinSet?: boolean;
  needsOnboarding: OnboardingPolicy;
}

/**
 * Turns a successful sign-in into a running session: stores the tokens,
 * loads the account, remembers the phone number for next time and chooses
 * between `onboarding` and `signedIn`. A fresh password sign-in counts as
 * unlocked, so the PIN is not asked straight after.
 */
export async function establishSession({
  apiClient,
  authSession,
  pinSet,
  needsOnboarding,
}: EstablishSessionOptions): Promise<SessionAccount> {
  const session = useSessionStore.getState();
  // The tokens go in first so the `/auth/me` call below is authorised.
  // The status stays as it is until the account is known.
  await session.replaceTokens(authSession);

  let account: SessionAccount = {
    user: authSession.user,
    memberships: authSession.memberships,
    pinSet: pinSet ?? false,
  };
  if (pinSet === undefined) {
    try {
      const { data: currentAccount } = await apiClient.GET("/auth/me");
      if (currentAccount) {
        account = currentAccount;
      }
    } catch (thrownValue) {
      await endSessionLocally();
      throw thrownValue;
    }
  }

  await session.setAccount(account);
  await rememberAccount(account);
  useAppLockStore
    .getState()
    .send({ type: "sessionStarted", hasPin: account.pinSet });
  await session.startSession(authSession, {
    needsOnboarding: await needsOnboarding(account),
  });
  return account;
}

/** Reloads `/auth/me` after something changed the account or its homes. */
export async function reloadAccount(
  apiClient: GatepassApiClient,
): Promise<SessionAccount | null> {
  const { data: currentAccount } = await apiClient.GET("/auth/me");
  if (!currentAccount) {
    return null;
  }
  await useSessionStore.getState().setAccount(currentAccount);
  await rememberAccount(currentAccount);
  return currentAccount;
}

interface SignOutOptions {
  apiClient: GatepassApiClient;
  queryClient: QueryClient;
  /** "Not you? Sign out": also forget the remembered number and home. */
  forgetAccount?: boolean;
}

/**
 * Signs out: tells the platform (best effort; the phone may be offline),
 * then erases the session, the PIN verifier and every cached answer.
 */
export async function signOut({
  apiClient,
  queryClient,
  forgetAccount = false,
}: SignOutOptions): Promise<void> {
  try {
    await apiClient.POST("/auth/logout");
  } catch {
    // The local session is erased whatever the platform answered.
  }
  await endSessionLocally();
  queryClient.clear();
  if (forgetAccount) {
    await useDevicePreferencesStore.getState().forgetAccount();
  }
}
