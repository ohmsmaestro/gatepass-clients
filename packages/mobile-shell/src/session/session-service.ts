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
import { secureStorage } from "../storage/secure-storage";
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

/**
 * Clears the session, the lock state and nothing on the platform.
 *
 * `revokeLater` is for a sign-out without internet: the refresh token is
 * set aside (Keychain / Keystore) so `sendPendingSessionRevocation` can
 * end the platform's copy of the session on the next start with a
 * connection. Everything else is wiped at once.
 */
export async function endSessionLocally(options?: {
  notice?: "sessionExpired";
  revokeLater?: boolean;
}): Promise<void> {
  const refreshTokenToRevoke = options?.revokeLater
    ? await useSessionStore.getState().readRefreshToken()
    : null;
  useAppLockStore.getState().send({ type: "sessionEnded" });
  await useSessionStore.getState().endSession(options);
  if (refreshTokenToRevoke !== null) {
    await secureStorage
      .write("pendingSessionRevocation", refreshTokenToRevoke)
      .catch(() => undefined);
  }
}

/**
 * Ends, on the platform, a session that was signed out without internet:
 * exchanges the refresh token that was set aside for an access token and
 * calls `POST /auth/logout` with it, which also drops the push token.
 * The token is forgotten once the platform answered, whatever it said (a
 * rejected token means the session is already over). A transport failure
 * keeps it for the next try. Call at start-up and on reconnect.
 */
export async function sendPendingSessionRevocation({
  baseUrl,
  clientName,
}: Pick<SessionRefresherOptions, "baseUrl" | "clientName">): Promise<void> {
  const refreshToken = await secureStorage.read("pendingSessionRevocation");
  if (refreshToken === null) {
    return;
  }
  const revocationClient = createGatepassApiClient({
    baseUrl,
    getDefaultHeaders: () => ({ "X-Client": clientName }),
  });
  try {
    const { data: tokenPair } = await revocationClient.POST(
      "/auth/token/refresh",
      { body: { refreshToken } },
    );
    if (tokenPair) {
      await revocationClient.POST("/auth/logout", {
        headers: { Authorization: `Bearer ${tokenPair.accessToken}` },
      });
    }
  } catch (thrownValue) {
    if (thrownValue instanceof AppError && thrownValue.isNetworkError) {
      return;
    }
  }
  await secureStorage.remove("pendingSessionRevocation");
}

function rejectAfter(timeoutMilliseconds: number): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(
      () =>
        reject(
          new AppError({
            code: "NETWORK_TIMEOUT",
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
  /**
   * Resolves when the user taps the splash screen ("Continue"): start-up
   * stops waiting for the platform and carries on with the stored account,
   * as it would after the five seconds. Without a stored account there is
   * nothing to continue with, so the wait goes on.
   */
  continueRequested?: Promise<void>;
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
  continueRequested,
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
      ...(continueRequested !== undefined && storedAccount !== null
        ? [continueRequested.then(() => storedAccount)]
        : []),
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

/** Waits before the second and the third read of the account at sign-in. */
const ACCOUNT_READ_RETRY_WAITS_MILLISECONDS = [1_000, 2_500] as const;

/** Answers worth asking again: the platform was busy or restarting. */
const TRANSIENT_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/**
 * `GET /auth/me` straight after a sign-in. The one-time code is spent by
 * then, so a passing failure (no answer, rate limit, a restarting
 * platform) is asked again twice before the sign-in is given up: the
 * person would otherwise be left with a code that no longer works.
 */
async function readAccountAfterSignIn(
  apiClient: GatepassApiClient,
): Promise<SessionAccount | undefined> {
  for (const waitMilliseconds of ACCOUNT_READ_RETRY_WAITS_MILLISECONDS) {
    try {
      const { data: currentAccount } = await apiClient.GET("/auth/me");
      return currentAccount;
    } catch (thrownValue) {
      const isTransient =
        thrownValue instanceof AppError &&
        (thrownValue.isNetworkError ||
          (thrownValue.status !== undefined &&
            TRANSIENT_STATUSES.has(thrownValue.status)));
      if (!isTransient) {
        throw thrownValue;
      }
      await new Promise((resolve) => setTimeout(resolve, waitMilliseconds));
    }
  }
  const { data: currentAccount } = await apiClient.GET("/auth/me");
  return currentAccount;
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
      const currentAccount = await readAccountAfterSignIn(apiClient);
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
