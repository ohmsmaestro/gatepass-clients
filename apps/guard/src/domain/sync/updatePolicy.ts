/**
 * When an over-the-air update may be applied (guard ARCHITECTURE section
 * 17, ADR-13). Pure: the caller passes the state and the time.
 *
 * An update reloads the JavaScript bundle, which must never happen during
 * a check or an alert. So it is applied only while no guard is signed in
 * (and nobody has touched the sign-in screens for a minute); a phone that
 * is never signed out takes it in the nightly window, once it has been left
 * alone for ten minutes.
 */
const NIGHTLY_WINDOW_START_MINUTES = 2 * 60;
const NIGHTLY_WINDOW_END_MINUTES = 4 * 60;
const NIGHTLY_IDLE_MILLISECONDS = 10 * 60_000;
/** Signed out, but someone may be picking a name or typing a PIN. */
const SIGNED_OUT_IDLE_MILLISECONDS = 60_000;

export interface UpdateMoment {
  /** A guard is signed in or on shift. */
  hasGuardSession: boolean;
  /** An emergency alert of this phone is open, or another gate's is showing. */
  hasOpenAlert: boolean;
  /** Minutes since midnight in the estate's time zone. */
  estateMinutesOfDay: number;
  /** Since the phone was last touched. */
  idleMilliseconds: number;
}

export function canApplyUpdate(moment: UpdateMoment): boolean {
  if (moment.hasOpenAlert) {
    return false;
  }
  if (!moment.hasGuardSession) {
    return moment.idleMilliseconds >= SIGNED_OUT_IDLE_MILLISECONDS;
  }
  return (
    moment.estateMinutesOfDay >= NIGHTLY_WINDOW_START_MINUTES &&
    moment.estateMinutesOfDay < NIGHTLY_WINDOW_END_MINUTES &&
    moment.idleMilliseconds >= NIGHTLY_IDLE_MILLISECONDS
  );
}
