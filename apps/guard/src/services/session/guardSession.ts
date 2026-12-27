import {
  type Schema,
  AppError,
  NETWORK_ERROR_CODE,
} from "@gatepass/api-client";
import { lagosDayKey } from "@gatepass/core";
import {
  guardApi,
  hasGuardToken,
  setGuardToken,
} from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import {
  recordShiftEnd,
  recordShiftStart,
} from "../../data/repositories/gateActions";
import { discardWalkInDrafts } from "../../data/repositories/gateDesk";
import { guardRepository } from "../../data/repositories/guardRepository";
import { handoverRepository } from "../../data/repositories/handoverRepository";
import { metaRepository } from "../../data/repositories/metaRepository";
import { outboxRepository } from "../../data/repositories/outboxRepository";
import {
  type StoredGuardSession,
  sessionRepository,
} from "../../data/repositories/sessionRepository";
import { buildGuardPicker } from "../../domain/roster/guardPicker";
import { copy } from "../../i18n/en";
import { toAppError } from "../../lib/errors";
import { useDeviceStore } from "../../state/deviceStore";
import { useGuardSessionStore } from "../../state/guardSessionStore";
import { useLockoutStore } from "../../state/lockoutStore";
import { trustedNow } from "../clock/trustedClock";
import { verifyPinAgainstVerifier } from "../crypto/argon2";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { createUuidVersion7, loadDeviceCrypto } from "../crypto/ed25519";
import { base64ToBytes, bytesToBase64Url } from "../crypto/encoding";
import { syncGuardDirectory } from "../sync/guardDirectorySync";
import { requestSync } from "../sync/syncEngine";
import { writeLog } from "../telemetry/telemetry";
import {
  adoptPlatformLock,
  adoptPlatformTriesLeft,
  recordCorrectPin,
  recordFailedPinAttempt,
  refreshLockout,
} from "./lockoutService";

/**
 * The guard session on top of the device enrolment (SYSTEM_DESIGN sections
 * 5 and 14): sign-in with the PIN (online, or offline against the synced
 * Argon2id verifier), sign-out back to the guard picker, and "Begin shift".
 */
export type SignInOutcome =
  | { kind: "signedIn" }
  | { kind: "wrongPin"; triesLeft: number }
  /** Third wrong PIN, or the platform says the phone is locked: 72. */
  | { kind: "locked" }
  /** The security lead reset this guard's PIN: the reset-code sheet. */
  | { kind: "resetRequired" }
  /** No signal and no verifier for this guard on the phone yet. */
  | { kind: "cannotVerifyOffline" }
  | { kind: "failed"; error: AppError };

function nowTimestamp(): string {
  return new Date(trustedNow()).toISOString();
}

async function createTimeOrderedId(): Promise<string> {
  const deviceCrypto = await loadDeviceCrypto();
  return createUuidVersion7(deviceCrypto.randomBytes(16), trustedNow());
}

/** Today's shift of a guard as the phone knows it, for an offline sign-in. */
function cachedShiftOf(guardId: string) {
  const nowMilliseconds = trustedNow();
  const picker = buildGuardPicker({
    guards: guardRepository.list(),
    rosterShifts: guardRepository.rosterShifts(),
    nowMilliseconds,
    todayKey: lagosDayKey(nowMilliseconds),
    dayKeyOf: lagosDayKey,
    searchText: "",
  });
  return (
    [...picker.rosteredRows, ...picker.otherRows].find(
      (row) => row.guardId === guardId,
    )?.shift ?? null
  );
}

async function startSession(
  session: StoredGuardSession,
  guardToken: string | null,
): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase !== null) {
    const openSession = sessionRepository.current();
    const previousShiftEndId =
      openSession !== null &&
      openSession.state === "ON_SHIFT" &&
      openSession.guardId !== session.guardId
        ? await createTimeOrderedId()
        : null;
    await gateDatabase.transaction(async (transaction) => {
      if (openSession !== null && previousShiftEndId !== null) {
        // The next guard signed in while a shift was open: close it first.
        await recordShiftEnd(
          transaction,
          {
            guardId: openSession.guardId,
            shiftId: openSession.shiftId,
            gateId: metaRepository.get("gate")?.id ?? null,
            trustedNowMilliseconds: trustedNow(),
            deviceNowMilliseconds: Date.now(),
            wasOffline: useDeviceStore.getState().connectivity !== "online",
          },
          {
            eventId: previousShiftEndId,
            reason: "NEXT_GUARD_SIGNED_IN",
            label: copy.outbox.shiftEnd(openSession.guardFirstName),
            logTitle: copy.shiftLog.shiftEnded(openSession.guardFirstName),
            logDetail: null,
          },
        );
      }
      if (openSession !== null && openSession.guardId !== session.guardId) {
        // Another guard takes the phone: the walk-in form left open goes.
        await discardWalkInDrafts(transaction);
      }
      await sessionRepository.save(transaction, session);
      await sessionRepository.markSeenToday(
        transaction,
        session.guardId,
        lagosDayKey(session.signedInAt),
        session.signedInAt,
      );
    });
  }
  if (guardToken === null) {
    await deviceKeyStore.clearGuardToken();
  } else {
    await deviceKeyStore.writeGuardToken(guardToken);
  }
  setGuardToken(guardToken);
  await recordCorrectPin();
  useGuardSessionStore.getState().setSession(session);
}

function sessionFromPlatform(
  platformSession: Schema<"GuardSession">,
): StoredGuardSession {
  const shift = platformSession.shift;
  return {
    guardId: platformSession.guard.id,
    guardFirstName: platformSession.guard.firstName,
    guardLastName: platformSession.guard.lastName,
    shiftId: shift?.id ?? null,
    isRostered: shift !== undefined && !shift.unrostered,
    rosteredStart: shift?.startsAt ?? null,
    rosteredEnd: shift?.endsAt ?? null,
    signedInAt: nowTimestamp(),
    startedAt: null,
    state: "SIGNED_IN",
    isSignedInOffline: false,
  };
}

async function wrongPinOutcome(isLocked: boolean): Promise<SignInOutcome> {
  return isLocked
    ? { kind: "locked" }
    : { kind: "wrongPin", triesLeft: useLockoutStore.getState().triesLeft };
}

/**
 * Judges a PIN for one guard. The platform's answer wins when it arrives
 * within three seconds; otherwise the phone decides with the cached
 * verifier and the session is marked as signed in offline.
 */
export async function signInGuard(
  guardId: string,
  pin: string,
): Promise<SignInOutcome> {
  if (await refreshLockout()) {
    return { kind: "locked" };
  }
  const cachedGuard = guardRepository.byId(guardId);
  // Started now so the verdict is ready if the network does not answer.
  const localVerdict: Promise<boolean | null> =
    cachedGuard?.pinVerifier != null
      ? verifyPinAgainstVerifier(pin, cachedGuard.pinVerifier)
      : Promise.resolve(null);

  try {
    const platformSession = await guardApi.createSession(guardId, pin);
    useDeviceStore.getState().update({ connectivity: "online" });
    await startSession(
      sessionFromPlatform(platformSession),
      platformSession.guardToken,
    );
    return { kind: "signedIn" };
  } catch (thrownValue) {
    const error = toAppError(thrownValue);
    if (!error.isNetworkError) {
      useDeviceStore.getState().update({ connectivity: "online" });
    }
    switch (error.code) {
      case "GUARD_PIN_INVALID": {
        const platformTriesLeft = error.numberDetail("triesLeft");
        const isLocked =
          platformTriesLeft === undefined
            ? await recordFailedPinAttempt()
            : await adoptPlatformTriesLeft(platformTriesLeft);
        if ((await localVerdict) === true) {
          // The PIN was changed elsewhere and the verifier here is stale.
          void syncGuardDirectory();
        }
        return wrongPinOutcome(isLocked);
      }
      case "DEVICE_LOCKED":
        await adoptPlatformLock(error.textDetail("lockedUntil"));
        return { kind: "locked" };
      case "GUARD_PIN_RESET_REQUIRED":
        return { kind: "resetRequired" };
      default:
        break;
    }
    if (!error.isNetworkError) {
      return { kind: "failed", error };
    }
    useDeviceStore.getState().update({ connectivity: "offline" });
  }

  // No answer from the platform: the phone decides.
  const isPinCorrect = await localVerdict;
  if (isPinCorrect === null || cachedGuard === null) {
    return { kind: "cannotVerifyOffline" };
  }
  if (!isPinCorrect) {
    return wrongPinOutcome(await recordFailedPinAttempt());
  }
  const cachedShift = cachedShiftOf(guardId);
  await startSession(
    {
      guardId,
      guardFirstName: cachedGuard.firstName,
      guardLastName: cachedGuard.lastName,
      shiftId: null,
      isRostered: cachedShift !== null,
      rosteredStart: cachedShift?.startsAt ?? null,
      rosteredEnd: cachedShift?.endsAt ?? null,
      signedInAt: nowTimestamp(),
      startedAt: null,
      state: "SIGNED_IN",
      isSignedInOffline: true,
    },
    null,
  );
  return { kind: "signedIn" };
}

/** Forgets the guard on this phone without telling the platform. */
export async function clearGuardSessionLocally(): Promise<void> {
  setGuardToken(null);
  await deviceKeyStore.clearGuardToken();
  await getGateDatabase()?.transaction(async (transaction) => {
    await sessionRepository.clear(transaction);
    // The form one guard left half filled is not the next guard's.
    await discardWalkInDrafts(transaction);
  });
  useGuardSessionStore.getState().setSession(null);
}

/**
 * Sign-out and hand-over: drops the guard session and returns the phone to
 * the guard picker. The device enrolment stays. Used by back and "Not
 * Musa?" before a shift starts; 98 and 99 call it after their own
 * `SHIFT_ENDED` work.
 */
export async function signOutGuard(): Promise<void> {
  if (hasGuardToken()) {
    // Best effort: the platform also closes sessions on its own.
    await guardApi.deleteCurrentSession().catch(() => undefined);
  }
  await clearGuardSessionLocally();
}

/**
 * Exchanges a device-signed assertion that this guard's PIN was verified
 * on this phone (contract `GuardOfflineAssertion`) for a guard token, and
 * keeps the token. The PIN is not asked again. Throws what the call threw;
 * resolves `null` when the phone has no device key to sign with.
 */
async function exchangeAssertionForGuardToken(
  session: StoredGuardSession,
  gateDatabase: NonNullable<ReturnType<typeof getGateDatabase>>,
): Promise<string | null> {
  const deviceSecrets = await deviceKeyStore.readDeviceSecrets();
  const devicePrivateKey = deviceSecrets
    ? base64ToBytes(deviceSecrets.devicePrivateKey)
    : null;
  if (devicePrivateKey === null) {
    return null;
  }
  const deviceSequence = await gateDatabase.transaction((transaction) =>
    metaRepository.nextDeviceSequence(transaction),
  );
  const deviceCrypto = await loadDeviceCrypto();
  const signature = deviceCrypto.sign(
    `${session.guardId}.${session.signedInAt}.${deviceSequence}`,
    devicePrivateKey,
  );
  const platformSession = await guardApi.createSessionFromOfflineAssertion({
    guardId: session.guardId,
    verifiedAt: session.signedInAt,
    deviceSeq: deviceSequence,
    signature: bytesToBase64Url(signature),
  });
  // The guard may have signed out, or another signed in, while the call
  // was away: the token then belongs to nobody on this phone.
  const currentSession = sessionRepository.current();
  if (
    currentSession === null ||
    currentSession.guardId !== session.guardId ||
    currentSession.signedInAt !== session.signedInAt
  ) {
    return null;
  }
  const upgradedSession: StoredGuardSession = {
    ...currentSession,
    shiftId: currentSession.shiftId ?? platformSession.shift?.id ?? null,
    isSignedInOffline: false,
  };
  await gateDatabase.transaction((transaction) =>
    sessionRepository.save(transaction, upgradedSession),
  );
  await deviceKeyStore.writeGuardToken(platformSession.guardToken);
  setGuardToken(platformSession.guardToken);
  useGuardSessionStore.getState().setSession(upgradedSession);
  return platformSession.guardToken;
}

/**
 * Makes sure the session has a guard token. A guard who signed in offline
 * is upgraded with a device-signed assertion that the PIN was verified on
 * this phone (contract `GuardOfflineAssertion`), so the PIN is not asked
 * again. Resolves `false` when there is still no token.
 */
export async function ensureGuardToken(): Promise<boolean> {
  if (hasGuardToken()) {
    return true;
  }
  const session = sessionRepository.current();
  const gateDatabase = getGateDatabase();
  if (session === null || !session.isSignedInOffline || gateDatabase === null) {
    return false;
  }
  try {
    return (
      (await exchangeAssertionForGuardToken(session, gateDatabase)) !== null
    );
  } catch (thrownValue) {
    if (
      thrownValue instanceof AppError &&
      thrownValue.code === "OFFLINE_ASSERTION_INVALID"
    ) {
      // The platform no longer trusts the offline sign-in: PIN again.
      await clearGuardSessionLocally();
    }
    return false;
  }
}

const HTTP_REQUEST_TIMEOUT = 408;
const HTTP_TOO_MANY_REQUESTS = 429;

/** The platform answered, and the answer will not change by asking again. */
function isRenewalRefused(thrownValue: unknown): boolean {
  if (!(thrownValue instanceof AppError) || thrownValue.status === undefined) {
    return false;
  }
  return (
    thrownValue.status >= 400 &&
    thrownValue.status < 500 &&
    thrownValue.status !== HTTP_REQUEST_TIMEOUT &&
    thrownValue.status !== HTTP_TOO_MANY_REQUESTS
  );
}

let renewalInProgress: Promise<string | null> | null = null;

async function renewGuardToken(): Promise<string | null> {
  const session = sessionRepository.current();
  const gateDatabase = getGateDatabase();
  if (session === null || gateDatabase === null) {
    return null;
  }
  try {
    const guardToken = await exchangeAssertionForGuardToken(
      session,
      gateDatabase,
    );
    if (guardToken === null) {
      // Nothing to sign with, or the guard left meanwhile: the call fails
      // as a call without signal and nothing is cleared here.
      throw new AppError({
        code: NETWORK_ERROR_CODE,
        message: "The guard session could not be renewed on this phone.",
      });
    }
    writeLog({ level: "info", component: "session", code: "session.renewed" });
    return guardToken;
  } catch (thrownValue) {
    if (isRenewalRefused(thrownValue)) {
      writeLog({
        level: "warning",
        component: "session",
        code: "session.renewal_refused",
      });
      return null;
    }
    throw thrownValue;
  }
}

/**
 * `401 AUTH_TOKEN_EXPIRED` on a `Guard` call (GRD-116; SYSTEM_DESIGN
 * sections 5 and 6): the session is renewed with the same device-signed
 * assertion that upgrades an offline sign-in, and the transport sends the
 * call again with the new token. The guard is not signed out and is not
 * asked for the PIN; the shift, the queued gate events (device-signed,
 * they never needed the guard token) and the queued requests of this
 * session are untouched and go up with the new token.
 *
 * - No signal while renewing: throws, the session and the old token stay,
 *   and the next `Guard` call tries again.
 * - The platform refuses the assertion (the sign-in is older than its
 *   limit, the PIN was reset since, the guard was removed): resolves
 *   `null`, and the transport ends the session as before, back to 70 for
 *   the PIN. Even then nothing queued is deleted.
 *
 * Calls that expire together share one renewal.
 */
export function renewExpiredGuardToken(): Promise<string | null> {
  renewalInProgress ??= renewGuardToken().finally(() => {
    renewalInProgress = null;
  });
  return renewalInProgress;
}

/** Remembers the rostered shift the briefing named, for `POST /guard/shift/start`. */
export async function rememberRosteredShift(
  shiftId: string | undefined,
  startsAt: string,
  endsAt: string,
): Promise<void> {
  const session = sessionRepository.current();
  const gateDatabase = getGateDatabase();
  if (session === null || gateDatabase === null || shiftId === undefined) {
    return;
  }
  if (session.shiftId === shiftId) {
    return;
  }
  const updatedSession: StoredGuardSession = {
    ...session,
    shiftId,
    isRostered: true,
    rosteredStart: startsAt,
    rosteredEnd: endsAt,
  };
  await gateDatabase.transaction((transaction) =>
    sessionRepository.save(transaction, updatedSession),
  );
  useGuardSessionStore.getState().setSession(updatedSession);
}

/**
 * "Begin shift" (GRD-137): the `SHIFT_STARTED` gate event, the queued `POST
 * /guard/shift/start` and the session change commit in one transaction, so
 * the shift starts with or without signal. The app then shows the scanner.
 */
export async function beginShift(): Promise<void> {
  const session = sessionRepository.current();
  const gateDatabase = getGateDatabase();
  if (session === null || gateDatabase === null) {
    throw new Error("There is no guard session to start a shift for.");
  }
  if (session.state === "ON_SHIFT") {
    return;
  }
  const startedAt = nowTimestamp();
  const eventId = await createTimeOrderedId();
  const requestId = await createTimeOrderedId();
  const rosteredShiftId = session.isRostered ? session.shiftId : null;
  const onShiftSession: StoredGuardSession = {
    ...session,
    startedAt,
    state: "ON_SHIFT",
  };

  await gateDatabase.transaction(async (transaction) => {
    const gate = metaRepository.get("gate");
    await recordShiftStart(
      transaction,
      {
        guardId: session.guardId,
        shiftId: session.shiftId,
        gateId: gate?.id ?? null,
        trustedNowMilliseconds: Date.parse(startedAt),
        deviceNowMilliseconds: Date.now(),
        wasOffline: useDeviceStore.getState().connectivity !== "online",
      },
      {
        eventId,
        isRostered: session.isRostered,
        rosterShiftId: rosteredShiftId,
        isSignedInOffline: session.isSignedInOffline,
        label: copy.outbox.shiftStart(session.guardFirstName),
        logTitle: copy.shiftLog.shiftStarted(session.guardFirstName),
        logDetail:
          gate === null
            ? null
            : copy.shiftLog.shiftStartedDetail(
                gate.name,
                handoverRepository.latestForGate(gate.id)
                  ?.fromGuardFirstName ?? null,
              ),
      },
    );
    await outboxRepository.enqueueRequest(transaction, {
      id: requestId,
      method: "POST",
      path: "/guard/shift/start",
      body: rosteredShiftId === null ? {} : { shiftId: rosteredShiftId },
      dependsOn: [],
      label: copy.outbox.shiftStart(session.guardFirstName),
      createdAt: startedAt,
    });
    await sessionRepository.save(transaction, onShiftSession);
  });
  useGuardSessionStore.getState().setSession(onShiftSession);

  // With a guard token the request goes out now; without one it waits in
  // the outbox for the sync engine. The idempotency key makes a resend safe.
  if (hasGuardToken()) {
    void guardApi
      .startShift(requestId, rosteredShiftId)
      .then(async (startedShift) => {
        const confirmedSession: StoredGuardSession = {
          ...onShiftSession,
          shiftId: startedShift.id,
        };
        await getGateDatabase()?.transaction(async (transaction) => {
          await outboxRepository.markRequestAccepted(
            transaction,
            requestId,
            startedShift,
          );
          if (sessionRepository.current()?.guardId === session.guardId) {
            await sessionRepository.save(transaction, confirmedSession);
          }
        });
        if (
          useGuardSessionStore.getState().session?.guardId === session.guardId
        ) {
          useGuardSessionStore.getState().setSession(confirmedSession);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        void requestSync("shiftStart");
      });
  } else {
    void requestSync("shiftStart");
  }
}
