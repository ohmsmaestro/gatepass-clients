import { type GatepassApiClient, AppError } from "@gatepass/api-client";
import { remainingPinAttempts } from "../app-lock/app-lock-machine";
import { useAppLockStore } from "../app-lock/app-lock-store";
import { useSessionStore } from "../session/session-store";
import { storeLocalPinVerifier, verifyPinLocally } from "./pin-verifier";

/** The platform gets this long before the phone checks the PIN itself. */
const ONLINE_VERIFY_TIMEOUT_MILLISECONDS = 2_000;

export type AppUnlockResult =
  | { outcome: "accepted" }
  /** Wrong PIN; `triesLeft` is absent when the platform did not say. */
  | { outcome: "rejected"; triesLeft: number | undefined }
  /** No more attempts; `until` is the platform's time, when given. */
  | { outcome: "lockedOut"; until: number | null }
  /** Offline and this phone has never verified the PIN: needs internet. */
  | { outcome: "unavailable" }
  | { outcome: "failed"; error: AppError };

/**
 * `PUT /auth/pin` without `currentPin` on an account that has a PIN: 422
 * `VALIDATION_FAILED` on the field `currentPin`. (Repeating the PIN that was
 * set is accepted by the platform and never gets here.)
 */
function isPinAlreadySetRefusal(thrownValue: unknown): boolean {
  return (
    thrownValue instanceof AppError &&
    thrownValue.code === "VALIDATION_FAILED" &&
    thrownValue.details.some(
      (errorDetail) => errorDetail.field === "currentPin",
    )
  );
}

interface CreateAppPinOptions {
  apiClient: GatepassApiClient;
  pin: string;
}

/**
 * Sets the account's first app PIN (`PUT /auth/pin`), keeps the offline
 * verifier on the phone and switches the lock on. Throws `AppError`
 * (`PIN_WEAK`, …) when the platform refuses the PIN. A retry with the same
 * PIN after a lost answer succeeds; a retry with another PIN is refused and
 * `pinSet` is read again from the platform.
 */
export async function createAppPin({
  apiClient,
  pin,
}: CreateAppPinOptions): Promise<void> {
  try {
    await apiClient.PUT("/auth/pin", { body: { pin } });
  } catch (thrownValue) {
    if (isPinAlreadySetRefusal(thrownValue)) {
      // An earlier request set a PIN and its answer was lost, and this one
      // asked for another PIN. The account is read again so the app knows
      // the PIN exists and asks for it instead of offering to create one.
      const { data: currentAccount } = await apiClient.GET("/auth/me");
      if (currentAccount) {
        await useSessionStore.getState().setAccount(currentAccount);
      }
    }
    throw thrownValue;
  }
  await storeLocalPinVerifier(pin);
  await useSessionStore.getState().setPinSet(true);
  useAppLockStore.getState().send({ type: "pinCreated" });
}

function timeOutOnlineVerify(): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(
      () =>
        reject(
          new AppError({
            code: "NETWORK_TIMEOUT",
            message: "The request took too long.",
          }),
        ),
      ONLINE_VERIFY_TIMEOUT_MILLISECONDS,
    );
  });
}

function parseTime(isoText: string | undefined): number | null {
  if (isoText === undefined) {
    return null;
  }
  const time = new Date(isoText).getTime();
  return Number.isNaN(time) ? null : time;
}

let isLocalPinUnlockAllowed: () => boolean = () => true;

/**
 * Lets the app switch the offline check of the PIN off: the tenant app
 * passes `() => !isDeviceCompromised()`, so a rooted or jailbroken phone
 * unlocks only with the platform's answer (tenant SYSTEM_DESIGN section
 * 12). Without a call the offline check is allowed.
 */
export function setLocalPinUnlockPolicy(isAllowed: () => boolean): void {
  isLocalPinUnlockAllowed = isAllowed;
}

async function unlockOffline(pin: string): Promise<AppUnlockResult> {
  const sendLockEvent = useAppLockStore.getState().send;
  if (!isLocalPinUnlockAllowed()) {
    // The PIN is not checked on this phone: unlocking needs the platform.
    return { outcome: "unavailable" };
  }
  const isCorrect = await verifyPinLocally(pin);
  if (isCorrect === null) {
    return { outcome: "unavailable" };
  }
  if (isCorrect) {
    sendLockEvent({ type: "pinAccepted" });
    return { outcome: "accepted" };
  }
  sendLockEvent({ type: "pinRejected" });
  const lockState = useAppLockStore.getState();
  return lockState.status === "lockedOut"
    ? { outcome: "lockedOut", until: lockState.lockedOutUntil }
    : { outcome: "rejected", triesLeft: remainingPinAttempts(lockState) };
}

interface UnlockWithPinOptions {
  apiClient: GatepassApiClient;
  pin: string;
}

/**
 * Unlocks the app with the PIN.
 *
 * Online, the platform decides (`POST /auth/pin/verify`, purpose `UNLOCK`).
 * Offline, or when it has not answered within two seconds, the verifier on
 * the phone decides, with its own limit of five wrong attempts. The result
 * is already applied to the app-lock state when this resolves.
 */
export async function unlockWithPin({
  apiClient,
  pin,
}: UnlockWithPinOptions): Promise<AppUnlockResult> {
  const sendLockEvent = useAppLockStore.getState().send;
  if (useAppLockStore.getState().status === "lockedOut") {
    return {
      outcome: "lockedOut",
      until: useAppLockStore.getState().lockedOutUntil,
    };
  }

  try {
    await Promise.race([
      apiClient.POST("/auth/pin/verify", { body: { pin, purpose: "UNLOCK" } }),
      timeOutOnlineVerify(),
    ]);
    // The platform accepted the PIN, so the phone can verify it offline
    // from now on, also when the PIN was created on another phone.
    void storeLocalPinVerifier(pin);
    sendLockEvent({ type: "pinAccepted" });
    return { outcome: "accepted" };
  } catch (thrownValue) {
    if (!(thrownValue instanceof AppError)) {
      throw thrownValue;
    }
    if (thrownValue.isNetworkError) {
      return unlockOffline(pin);
    }
    if (thrownValue.code === "PIN_INVALID") {
      return {
        outcome: "rejected",
        triesLeft: thrownValue.numberDetail("triesLeft"),
      };
    }
    if (thrownValue.code === "PIN_LOCKED") {
      const lockedUntil = parseTime(thrownValue.textDetail("lockedUntil"));
      sendLockEvent({ type: "pinLockedByServer", until: lockedUntil });
      return { outcome: "lockedOut", until: lockedUntil };
    }
    return { outcome: "failed", error: thrownValue };
  }
}

/** A password sign-in from the lock screen: unlocks and clears PIN lockout. */
export function unlockWithPassword(): void {
  useAppLockStore.getState().send({ type: "passwordAccepted" });
}
