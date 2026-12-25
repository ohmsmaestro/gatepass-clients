import { type VisitCategory, overstaySeconds } from "./visitRules";

/**
 * Delivery timers and overstay alerts (SYSTEM_DESIGN section 11.1). The
 * rules are pure: the timer service gives them the visits inside and the
 * trusted time, and schedules, fires and cancels what they return.
 */
export type VisitTimerKind = "DELIVERY" | "OVERSTAY";

export interface TimedVisit {
  id: string;
  category: VisitCategory;
  visitorName: string;
  unitLabel: string;
  /** Epoch milliseconds; `null` = no limit known. */
  allowedUntilMilliseconds: number | null;
  status: "INSIDE" | "LEFT";
}

export interface VisitTimer {
  visitId: string;
  kind: VisitTimerKind;
  firesAtMilliseconds: number;
}

export function timerKindFor(category: VisitCategory): VisitTimerKind {
  return category === "DELIVERY" ? "DELIVERY" : "OVERSTAY";
}

/**
 * One timer per visit still inside that has a limit: a delivery at check-in
 * plus the estate's delivery limit, every other visit at its allowed-until
 * (both are what `allowedUntil` holds). Sorted soonest first.
 */
export function planVisitTimers(visits: readonly TimedVisit[]): VisitTimer[] {
  return visits
    .filter(
      (visit) =>
        visit.status === "INSIDE" && visit.allowedUntilMilliseconds !== null,
    )
    .map((visit) => ({
      visitId: visit.id,
      kind: timerKindFor(visit.category),
      firesAtMilliseconds: visit.allowedUntilMilliseconds as number,
    }))
    .sort(
      (first, second) => first.firesAtMilliseconds - second.firesAtMilliseconds,
    );
}

export interface OverstayedVisit {
  visit: TimedVisit;
  overstayedSeconds: number;
}

/** Visits inside past their time, the longest overstay first. */
export function overstayedVisits(
  visits: readonly TimedVisit[],
  nowMilliseconds: number,
): OverstayedVisit[] {
  return visits
    .filter((visit) => visit.status === "INSIDE")
    .map((visit) => ({
      visit,
      overstayedSeconds: overstaySeconds(
        visit.allowedUntilMilliseconds,
        nowMilliseconds,
      ),
    }))
    .filter((overstayed) => overstayed.overstayedSeconds > 0)
    .sort(
      (first, second) => second.overstayedSeconds - first.overstayedSeconds,
    );
}

/**
 * The timers that have come due and have not sounded yet. `firedVisitIds`
 * is what the `timers` table remembers, so an alarm sounds once per visit
 * even across restarts.
 */
export function timersToFire<
  Timer extends Pick<VisitTimer, "visitId" | "firesAtMilliseconds">,
>(
  timers: readonly Timer[],
  firedVisitIds: ReadonlySet<string>,
  nowMilliseconds: number,
): Timer[] {
  return timers.filter(
    (timer) =>
      timer.firesAtMilliseconds <= nowMilliseconds &&
      !firedVisitIds.has(timer.visitId),
  );
}

/** Whole minutes for the banner ("overstayed by 3 min"); at least 1 once overdue. */
export function overstayMinutes(overstayedSeconds: number): number {
  return overstayedSeconds <= 0
    ? 0
    : Math.max(1, Math.floor(overstayedSeconds / 60));
}
