import { formatDuration } from "@gatepass/core";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { gateCache } from "../../data/repositories/gateCacheRepository";
import {
  markTimerFired,
  replaceTimers,
  setTimerNotification,
} from "../../data/repositories/gateDesk";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import {
  type TimedVisit,
  overstayMinutes,
  planVisitTimers,
  timersToFire,
} from "../../domain/visits/overstay";
import { copy } from "../../i18n/en";
import { clockOffset, trustedNow } from "../clock/trustedClock";
import {
  ALARM_CHANNEL,
  cancelNotice,
  scheduleNotice,
  showNotice,
} from "../notifications/localNotifications";

/**
 * Delivery timers and overstay alarms (SYSTEM_DESIGN section 11.1). The
 * plan is rebuilt from the visits inside at app start, after every sync and
 * whenever a visit changes, so it covers visitors let in at other gates and
 * survives a restart. When a timer comes due the phone vibrates, shows a
 * notification and the banners on 74 and 88 pick the visit up by themselves.
 *
 * With the app in the background the notification that was scheduled with
 * the operating system at the visit's allowed-until does the alerting.
 */
const CHECK_INTERVAL_MILLISECONDS = 30_000;

let checkTimer: ReturnType<typeof setInterval> | null = null;
let unsubscribeFromVisits: (() => void) | null = null;
let rebuildInProgress: Promise<void> | null = null;
let shouldRebuildAgain = false;

function timedVisits(): TimedVisit[] {
  return gateCache.visitsInside().map((visit) => ({
    id: visit.id,
    category: visit.category,
    visitorName: visit.visitorName,
    unitLabel: visit.unitLabel,
    allowedUntilMilliseconds: visit.allowedUntilMilliseconds,
    status: visit.status,
  }));
}

function noticeFor(visitorName: string, overstayedSeconds: number) {
  return {
    title: copy.scan.overstayBanner(
      visitorName,
      formatDuration(overstayMinutes(overstayedSeconds)),
    ),
    body: copy.timers.alarmBody,
    channel: ALARM_CHANNEL,
  } as const;
}

async function rebuild(): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return;
  }
  const visits = timedVisits();
  const visitsById = new Map(visits.map((visit) => [visit.id, visit]));
  const plan = planVisitTimers(visits);
  const before = new Map(
    gateDesk.timers().map((timer) => [timer.visitId, timer]),
  );
  await gateDatabase.transaction((transaction) =>
    replaceTimers(transaction, plan),
  );
  // Timers of visitors who left: their scheduled notices go too.
  for (const [visitId, timer] of before) {
    if (!visitsById.has(visitId)) {
      await cancelNotice(timer.notificationId);
    }
  }

  const nowMilliseconds = trustedNow();
  for (const timer of plan) {
    const previous = before.get(timer.visitId);
    const visit = visitsById.get(timer.visitId);
    const isUnchanged =
      previous !== undefined &&
      previous.firesAtMilliseconds === timer.firesAtMilliseconds &&
      previous.notificationId !== null;
    if (
      visit === undefined ||
      isUnchanged ||
      timer.firesAtMilliseconds <= nowMilliseconds
    ) {
      continue;
    }
    await cancelNotice(previous?.notificationId ?? null);
    const notificationId = await scheduleNotice(
      { ...noticeFor(visit.visitorName, 60), data: { visitId: visit.id } },
      // The operating system fires on its own clock, not the trusted one.
      timer.firesAtMilliseconds - clockOffset(),
    );
    await gateDatabase.transaction((transaction) =>
      setTimerNotification(transaction, timer.visitId, notificationId),
    );
  }
  await fireDueTimers();
}

/** Sounds the alarm, once, for every timer that has come due. */
async function fireDueTimers(): Promise<void> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return;
  }
  const storedTimers = gateDesk.timers();
  const firedVisitIds = new Set(
    storedTimers
      .filter((timer) => timer.hasFired)
      .map((timer) => timer.visitId),
  );
  const nowMilliseconds = trustedNow();
  const dueTimers = timersToFire(storedTimers, firedVisitIds, nowMilliseconds);
  for (const timer of dueTimers) {
    const visit = gateCache.visitById(timer.visitId);
    await gateDatabase.transaction((transaction) =>
      markTimerFired(transaction, timer.visitId),
    );
    if (visit === null || visit.status !== "INSIDE") {
      continue;
    }
    // The scheduled notice may already have been delivered in the
    // background; one more now costs a buzz and never misses an overstay.
    await cancelNotice(timer.notificationId);
    await showNotice({
      ...noticeFor(
        visit.visitorName,
        (nowMilliseconds - timer.firesAtMilliseconds) / 1000,
      ),
      data: { visitId: visit.id },
    });
  }
}

/** Rebuilds the timer plan; calls while a rebuild runs make one more follow. */
export function rebuildVisitTimers(): Promise<void> {
  if (rebuildInProgress !== null) {
    shouldRebuildAgain = true;
    return rebuildInProgress;
  }
  rebuildInProgress = rebuild()
    .catch(() => undefined)
    .finally(() => {
      rebuildInProgress = null;
      if (shouldRebuildAgain) {
        shouldRebuildAgain = false;
        void rebuildVisitTimers();
      }
    });
  return rebuildInProgress;
}

/** Starts the 30 second check and follows the visits table. Safe to call again. */
export function startVisitTimers(): void {
  checkTimer ??= setInterval(() => {
    void fireDueTimers().catch(() => undefined);
  }, CHECK_INTERVAL_MILLISECONDS);
  unsubscribeFromVisits ??=
    getGateDatabase()?.onChange((changedTables) => {
      if (changedTables.includes("visits_inside")) {
        void rebuildVisitTimers();
      }
    }) ?? null;
  void rebuildVisitTimers();
}

export function stopVisitTimers(): void {
  if (checkTimer !== null) {
    clearInterval(checkTimer);
    checkTimer = null;
  }
  unsubscribeFromVisits?.();
  unsubscribeFromVisits = null;
}
