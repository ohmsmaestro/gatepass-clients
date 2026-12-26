import { guardApi, hasGuardToken } from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { recordShiftEnd } from "../../data/repositories/gateActions";
import { metaRepository } from "../../data/repositories/metaRepository";
import { sessionRepository } from "../../data/repositories/sessionRepository";
import { copy } from "../../i18n/en";
import { useDeviceStore } from "../../state/deviceStore";
import { useSignInNoticeStore } from "../../state/signInNoticeStore";
import { trustedNow } from "../clock/trustedClock";
import { createUuidVersion7, loadDeviceCrypto } from "../crypto/ed25519";
import { requestSync } from "../sync/syncEngine";
import { clearGuardSessionLocally } from "./guardSession";

/**
 * Shifts that end without a handover (GRD-178).
 *
 * - `guard.signed_out` / `GUARD_SIGNED_OUT`: the security lead reset the
 *   guard's PIN (`reason: PIN_RESET`) or removed the guard
 *   (`GUARD_REMOVED`). The shift is closed on the phone with `SHIFT_ENDED`
 *   and the picker says why.
 * - A shift the platform closed by itself (two hours after its rostered
 *   end): found after a sync, cleared without an event because the
 *   platform already holds the end of the shift.
 */
const HOUR_MILLISECONDS = 3_600_000;
const AUTO_CLOSE_AFTER_ROSTERED_END_MILLISECONDS = 2 * HOUR_MILLISECONDS;
/** An unrostered shift has no end to wait for: it is asked about this often. */
const UNROSTERED_CHECK_MILLISECONDS = HOUR_MILLISECONDS;

let lastShiftCheckAt = 0;
let shiftCheckInProgress = false;

/**
 * The guard on this phone was signed out by the platform. `guardId` is the
 * guard the message names; a message about another guard changes nothing.
 */
export async function signOutAfterPinReset(
  guardId: string | null,
  /** `PIN_RESET` or `GUARD_REMOVED`; anything else reads as a PIN reset. */
  reason: string | null = null,
): Promise<void> {
  const session = sessionRepository.current();
  const gateDatabase = getGateDatabase();
  if (
    session === null ||
    gateDatabase === null ||
    (guardId !== null && guardId !== session.guardId)
  ) {
    return;
  }
  if (session.state === "ON_SHIFT") {
    const deviceCrypto = await loadDeviceCrypto();
    const eventId = createUuidVersion7(
      deviceCrypto.randomBytes(16),
      trustedNow(),
    );
    await gateDatabase
      .transaction((transaction) =>
        recordShiftEnd(
          transaction,
          {
            guardId: session.guardId,
            shiftId: session.shiftId,
            gateId: metaRepository.get("gate")?.id ?? null,
            trustedNowMilliseconds: trustedNow(),
            deviceNowMilliseconds: Date.now(),
            wasOffline: useDeviceStore.getState().connectivity !== "online",
          },
          {
            eventId,
            // The contract has no reason for a forced sign-out; this is the
            // one that means "ended without the guard handing over".
            reason: "NEXT_GUARD_SIGNED_IN",
            label: copy.outbox.shiftEnd(session.guardFirstName),
            logTitle: copy.shiftLog.shiftEnded(session.guardFirstName),
            logDetail: null,
          },
        ),
      )
      .catch(() => undefined);
  }
  await clearGuardSessionLocally();
  useSignInNoticeStore
    .getState()
    .setNotice(reason === "GUARD_REMOVED" ? "guardRemoved" : "pinReset");
  void requestSync("afterAction");
}

/**
 * After a sync: asks the platform whether this guard's shift is still open,
 * once the shift is old enough to have been closed automatically.
 */
export async function checkForClosedShift(): Promise<void> {
  const session = sessionRepository.current();
  if (
    shiftCheckInProgress ||
    session === null ||
    session.state !== "ON_SHIFT" ||
    session.startedAt === null ||
    !hasGuardToken()
  ) {
    return;
  }
  const nowMilliseconds = trustedNow();
  const rosteredEnd =
    session.rosteredEnd === null ? Number.NaN : Date.parse(session.rosteredEnd);
  const isDue = Number.isNaN(rosteredEnd)
    ? nowMilliseconds - lastShiftCheckAt >= UNROSTERED_CHECK_MILLISECONDS &&
      nowMilliseconds - Date.parse(session.startedAt) >=
        UNROSTERED_CHECK_MILLISECONDS
    : nowMilliseconds >=
      rosteredEnd + AUTO_CLOSE_AFTER_ROSTERED_END_MILLISECONDS;
  if (!isDue) {
    return;
  }
  shiftCheckInProgress = true;
  lastShiftCheckAt = nowMilliseconds;
  try {
    // A shift start still in the outbox means the platform cannot know the
    // shift yet: nothing to conclude.
    const pendingStarts = await getGateDatabase()?.transaction((transaction) =>
      transaction.query<{ id: string }>(
        `SELECT id FROM outbox_requests
         WHERE path = '/guard/shift/start' AND state = 'PENDING' LIMIT 1`,
      ),
    );
    if (pendingStarts === undefined || pendingStarts.length > 0) {
      return;
    }
    const me = await guardApi.getMe();
    const isStillOpen = me.shift != null;
    if (
      !isStillOpen &&
      sessionRepository.current()?.guardId === session.guardId
    ) {
      await clearGuardSessionLocally();
      useSignInNoticeStore.getState().setNotice("shiftClosed");
    }
  } catch {
    // Asked again after a later sync.
  } finally {
    shiftCheckInProgress = false;
  }
}
