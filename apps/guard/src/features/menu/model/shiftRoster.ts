import { guardRepository } from "../../../data/repositories/guardRepository";
import type { CachedRosterShift } from "../../../domain/roster/guardPicker";

/** How long before or after my end the next guard's shift may start. */
const HANDOVER_WINDOW_MILLISECONDS = 3 * 60 * 60 * 1000;

export interface NextGuard {
  id: string;
  firstName: string;
  lastName: string;
  shift: CachedRosterShift;
  /** The roster says their shift has started. */
  hasArrived: boolean;
}

/**
 * The guard who takes this gate after `guardId`: the rostered shift at the
 * gate that starts closest to the end of this one.
 */
export function findNextGuard(
  guardId: string,
  gateName: string,
  shiftEndsAtMilliseconds: number,
): NextGuard | null {
  const nextShift = guardRepository
    .rosterShifts()
    .filter(
      (shift) =>
        shift.guardId !== guardId &&
        shift.gateName === gateName &&
        Math.abs(Date.parse(shift.startsAt) - shiftEndsAtMilliseconds) <=
          HANDOVER_WINDOW_MILLISECONDS,
    )
    .sort(
      (first, second) =>
        Math.abs(Date.parse(first.startsAt) - shiftEndsAtMilliseconds) -
        Math.abs(Date.parse(second.startsAt) - shiftEndsAtMilliseconds),
    )[0];
  if (nextShift === undefined) {
    return null;
  }
  const guard = guardRepository.byId(nextShift.guardId);
  if (guard === null) {
    return null;
  }
  return {
    id: guard.id,
    firstName: guard.firstName,
    lastName: guard.lastName,
    shift: nextShift,
    hasArrived: nextShift.state === "STARTED" || nextShift.state === "ON_SHIFT",
  };
}

/** Start of this guard's next rostered shift after `afterMilliseconds`. */
export function findOwnNextShiftStart(
  guardId: string,
  afterMilliseconds: number,
): string | null {
  return (
    guardRepository
      .rosterShifts()
      .filter(
        (shift) =>
          shift.guardId === guardId &&
          Date.parse(shift.startsAt) > afterMilliseconds,
      )
      .sort(
        (first, second) =>
          Date.parse(first.startsAt) - Date.parse(second.startsAt),
      )[0]?.startsAt ?? null
  );
}

/** "Day", "Night": the template of the guard's shift today, when known. */
export function templateNameOf(guardId: string): string | null {
  return (
    guardRepository.byId(guardId)?.pickerSnapshot?.shiftToday?.templateName ??
    null
  );
}
