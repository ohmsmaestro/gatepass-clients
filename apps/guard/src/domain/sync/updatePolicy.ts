/**
 * When an over-the-air update may be applied (guard ARCHITECTURE section
 * 17, GRD-178). Pure: the caller passes the state.
 *
 * An update reloads the JavaScript bundle, which must never happen during
 * a check or an alert. So it is applied ONLY while no guard is signed in
 * (and nobody has touched the sign-in screens for a minute).
 *
 * Coordinator decision (26 Dec 2026), overriding ADR-13: ADR-13 also let a
 * phone that is never signed out take the update in a 02:00–04:00 window
 * once it had been left alone for ten minutes. The ticket rule (GRD-178,
 * "An OTA update is applied only while no guard is signed in") is the
 * stricter one and wins: there is no signed-in window. A phone whose guard
 * never signs out takes the update after the next sign-out, handover or
 * automatic shift close.
 */
/** Signed out, but someone may be picking a name or typing a PIN. */
const SIGNED_OUT_IDLE_MILLISECONDS = 60_000;

export interface UpdateMoment {
  /** A guard is signed in or on shift. */
  hasGuardSession: boolean;
  /** An emergency alert of this phone is open, or another gate's is showing. */
  hasOpenAlert: boolean;
  /** Since the phone was last touched. */
  idleMilliseconds: number;
}

export function canApplyUpdate(moment: UpdateMoment): boolean {
  if (moment.hasOpenAlert || moment.hasGuardSession) {
    return false;
  }
  return moment.idleMilliseconds >= SIGNED_OUT_IDLE_MILLISECONDS;
}

/** What the phone knows when a database migration has just failed. */
export interface FailedMigrationMoment {
  /** `expo-updates` is active in this build. */
  isUpdatesEnabled: boolean;
  /** The running bundle is the one inside the installed app. */
  isEmbeddedBundle: boolean;
  /** `expo-updates` already fell back to the embedded bundle this launch. */
  isEmergencyLaunch: boolean;
  /** The id of the running update. */
  updateId: string | null;
  /** The update a roll-back was last asked for, kept across restarts. */
  rollBackRequestedForUpdateId: string | null;
}

/**
 * Whether a failed migration should roll the over-the-air update back
 * (ARCHITECTURE section 17, GRD-187). Only a downloaded update can be
 * rolled back: the bundle inside the app has nothing older behind it. And
 * only once per update: if the roll-back was asked for and the same update
 * is running again, asking again would only crash the phone in a loop, so
 * the app shows its "couldn't start" screen instead.
 */
export function shouldRollBackUpdate(moment: FailedMigrationMoment): boolean {
  return (
    moment.isUpdatesEnabled &&
    !moment.isEmbeddedBundle &&
    !moment.isEmergencyLaunch &&
    moment.updateId !== null &&
    moment.rollBackRequestedForUpdateId !== moment.updateId
  );
}
