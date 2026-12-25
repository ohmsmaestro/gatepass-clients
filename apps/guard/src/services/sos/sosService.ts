import { AppError } from "@gatepass/api-client";
import { guardApi, hasGuardToken } from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import {
  type SosRecipient,
  type SosType,
  type StoredSosAlert,
  insertSosAlert,
  updateSosAlert,
} from "../../data/repositories/gateDesk";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { insertShiftLog } from "../../data/repositories/gateWrites";
import { metaRepository } from "../../data/repositories/metaRepository";
import { outboxRepository } from "../../data/repositories/outboxRepository";
import { sessionRepository } from "../../data/repositories/sessionRepository";
import { copy } from "../../i18n/en";
import { trustedNow } from "../clock/trustedClock";
import { createGateId } from "../gate/gateService";
import {
  EMERGENCY_CHANNEL,
  showNotice,
  stopVibration,
} from "../notifications/localNotifications";
import {
  OUTBOX_PATHS,
  deliverSos,
  storeSosAnswer,
} from "../sync/outboxSenders";
import { requestSyncAfterAction } from "../sync/syncEngine";

/**
 * Emergency alerts (SYSTEM_DESIGN section 13).
 *
 * Raising: the alert row and its queued `POST /guard/sos` are committed
 * before any network call, and one idempotency key (the alert's id) is used
 * for every attempt on every path. Delivery is tried every 2 seconds for 30
 * minutes, on its own timer rather than the sync cycle. A restart finds the
 * open alert and resumes.
 *
 * The SMS fallback from the SIM needs the native `modules/sos-sms`, which
 * this app does not have yet: after 10 seconds without an answer the alert
 * is marked `FAILED` and 93 tells the guard to call, while the retries go on.
 */
const RETRY_MILLISECONDS = 2_000;
const CALL_PROMPT_AFTER_MILLISECONDS = 10_000;
const GIVE_UP_AFTER_MILLISECONDS = 30 * 60_000;

let deliveryTimer: ReturnType<typeof setTimeout> | null = null;
let deliveringAlertId: string | null = null;

function stopDelivery(): void {
  if (deliveryTimer !== null) {
    clearTimeout(deliveryTimer);
    deliveryTimer = null;
  }
  deliveringAlertId = null;
}

async function attemptDelivery(alertId: string): Promise<void> {
  const alert = gateDesk.sosAlert(alertId);
  if (
    alert === null ||
    (alert.state !== "SENDING" && alert.state !== "FAILED") ||
    deliveringAlertId !== alertId
  ) {
    stopDelivery();
    return;
  }
  const gateDatabase = getGateDatabase();
  try {
    const answer = await deliverSos(alertId);
    await gateDatabase?.transaction((transaction) =>
      outboxRepository.markRequestAccepted(transaction, alertId, answer),
    );
    stopDelivery();
    return;
  } catch (thrownValue) {
    const isRefused =
      thrownValue instanceof AppError &&
      !thrownValue.isNetworkError &&
      thrownValue.status !== undefined &&
      thrownValue.status >= 400 &&
      thrownValue.status < 500 &&
      thrownValue.status !== 401 &&
      thrownValue.status !== 408 &&
      thrownValue.status !== 429;
    const age = trustedNow() - alert.raisedAtMilliseconds;
    if (
      (isRefused || age >= CALL_PROMPT_AFTER_MILLISECONDS) &&
      alert.state === "SENDING"
    ) {
      // "Couldn’t send. Call now." The retries continue underneath.
      await gateDatabase?.transaction((transaction) =>
        updateSosAlert(transaction, alertId, { state: "FAILED" }),
      );
    }
    if (isRefused || age >= GIVE_UP_AFTER_MILLISECONDS) {
      stopDelivery();
      return;
    }
  }
  deliveryTimer = setTimeout(() => {
    void attemptDelivery(alertId);
  }, RETRY_MILLISECONDS);
}

function startDelivery(alertId: string): void {
  if (deliveringAlertId === alertId) {
    return;
  }
  stopDelivery();
  deliveringAlertId = alertId;
  void attemptDelivery(alertId);
}

/**
 * The hold completed: saves the alert and starts sending. Resolves the
 * alert's id, or `null` when it could not be saved (93 is not shown then).
 */
export async function raiseSos(
  type: SosType,
  holdMilliseconds: number,
): Promise<string | null> {
  const gateDatabase = getGateDatabase();
  if (gateDatabase === null) {
    return null;
  }
  const alertId = await createGateId();
  const session = sessionRepository.current();
  const raisedAt = trustedNow();
  const gate = metaRepository.get("gate");
  try {
    await gateDatabase.transaction(async (transaction) => {
      await insertSosAlert(transaction, {
        id: alertId,
        direction: "OUTGOING",
        incidentId: null,
        reference: null,
        type,
        guardId: session?.guardId ?? null,
        holdMilliseconds: Math.round(holdMilliseconds),
        raisedAtMilliseconds: raisedAt,
        state: "SENDING",
        gateName: gate?.name ?? null,
        raisedByFirstName: session?.guardFirstName ?? null,
      });
      await outboxRepository.enqueueRequest(transaction, {
        id: alertId,
        method: "POST",
        path: OUTBOX_PATHS.sos,
        body: { alertId },
        dependsOn: [],
        label: copy.outbox.sos(copy.sos.types[type]),
        createdAt: new Date(raisedAt).toISOString(),
      });
      await insertShiftLog(transaction, {
        eventId: alertId,
        atMilliseconds: raisedAt,
        kind: "SOS",
        filter: "INCIDENTS",
        title: copy.shiftLog.sos(copy.sos.types[type]),
        detail: gate?.name ?? null,
        guardId: session?.guardId ?? null,
        visitId: null,
        passId: null,
      });
    });
  } catch {
    return null;
  }
  startDelivery(alertId);
  return alertId;
}

/** At start-up: an alert that was still open keeps sending and 93 reopens. */
export function resumeSos(): StoredSosAlert | null {
  const alert = gateDesk.activeSosAlert();
  if (
    alert !== null &&
    (alert.state === "SENDING" || alert.state === "FAILED")
  ) {
    startDelivery(alert.id);
  }
  return alert;
}

/** The poll behind 93: who has seen the alert, and whether it was closed. */
export async function refreshSos(alertId: string): Promise<void> {
  const alert = gateDesk.sosAlert(alertId);
  if (alert === null || alert.incidentId === null || !hasGuardToken()) {
    return;
  }
  try {
    await storeSosAnswer(alert.id, await guardApi.getSos(alert.incidentId));
  } catch {
    // `sos.updated` or the next poll brings it.
  }
}

/**
 * "I’m safe now · cancel alert". An alert the platform has is cancelled by
 * the queued `POST /guard/sos/{id}/cancel`; one that never left the phone is
 * simply withdrawn.
 */
export async function cancelSos(alertId: string): Promise<void> {
  const gateDatabase = getGateDatabase();
  const alert = gateDesk.sosAlert(alertId);
  if (gateDatabase === null || alert === null) {
    return;
  }
  stopDelivery();
  const requestId = await createGateId();
  await gateDatabase.transaction(async (transaction) => {
    await updateSosAlert(transaction, alert.id, { state: "CANCELLED" });
    if (alert.incidentId === null) {
      await transaction.execute(
        "DELETE FROM outbox_requests WHERE id = ? AND state = 'PENDING'",
        [alert.id],
      );
      return;
    }
    await outboxRepository.enqueueRequest(transaction, {
      id: requestId,
      method: "POST",
      path: OUTBOX_PATHS.sosCancel,
      body: { alertId: alert.id },
      dependsOn: [],
      label: copy.outbox.sosCancel,
      createdAt: new Date(trustedNow()).toISOString(),
    });
  });
  requestSyncAfterAction();
}

/** The fields of `sos.raised`, `sos.updated` and `incident.closed`, read leniently. */
export interface SosMessage {
  incidentId: string;
  type?: string | null;
  status?: string | null;
  gateId?: string | null;
  gateName?: string | null;
  raisedByFirstName?: string | null;
  recipients?: readonly Partial<SosRecipient>[];
}

function sosTypeOf(type: string | null | undefined): SosType {
  switch ((type ?? "").replace(/^SOS_/, "")) {
    case "FIRE":
      return "FIRE";
    case "MEDICAL":
      return "MEDICAL";
    case "OTHER":
      return "OTHER";
    default:
      return "SECURITY_THREAT";
  }
}

/**
 * `sos.raised` (or push `SOS_RAISED`). An alert from another gate is stored
 * and announced; `SosIncoming` opens over whatever is on screen. The echo
 * of this phone's own alert is ignored.
 */
export async function receiveSosRaised(message: SosMessage): Promise<void> {
  const gateDatabase = getGateDatabase();
  const ownGate = metaRepository.get("gate");
  if (
    gateDatabase === null ||
    gateDesk.sosAlert(message.incidentId) !== null ||
    (message.gateId != null && message.gateId === ownGate?.id)
  ) {
    return;
  }
  const type = sosTypeOf(message.type);
  await gateDatabase.transaction((transaction) =>
    insertSosAlert(transaction, {
      id: message.incidentId,
      direction: "INCOMING",
      incidentId: message.incidentId,
      reference: null,
      type,
      guardId: null,
      holdMilliseconds: 0,
      raisedAtMilliseconds: trustedNow(),
      state: "SENT_DATA",
      gateName: message.gateName ?? null,
      raisedByFirstName: message.raisedByFirstName ?? null,
    }),
  );
  await showNotice({
    title: copy.sosIncoming.title(
      message.gateName ?? copy.sosIncoming.anotherGate,
    ),
    body: copy.sosIncoming.detail(
      copy.sos.types[type],
      message.raisedByFirstName ?? null,
    ),
    channel: EMERGENCY_CHANNEL,
    data: { incidentId: message.incidentId },
  });
}

/** `sos.updated`: receipts for this phone's alert, or the end of another gate's. */
export async function receiveSosUpdated(message: SosMessage): Promise<void> {
  const alert = gateDesk.sosAlert(message.incidentId);
  if (alert === null) {
    return;
  }
  const state =
    message.status === "CANCELLED"
      ? "CANCELLED"
      : message.status === "CLOSED"
        ? "CLOSED"
        : undefined;
  await getGateDatabase()?.transaction((transaction) =>
    updateSosAlert(transaction, alert.id, {
      ...(state === undefined ? {} : { state }),
      ...(message.recipients === undefined
        ? {}
        : { recipients: message.recipients }),
    }),
  );
  if (alert.direction === "OUTGOING" && message.recipients === undefined) {
    void refreshSos(alert.id);
  }
}

/** `incident.closed`: "The estate closed this alert." */
export async function receiveIncidentClosed(incidentId: string): Promise<void> {
  const alert = gateDesk.sosAlert(incidentId);
  if (alert === null) {
    return;
  }
  if (alert.direction === "OUTGOING") {
    stopDelivery();
  }
  await getGateDatabase()?.transaction((transaction) =>
    updateSosAlert(transaction, alert.id, { state: "CLOSED" }),
  );
}

async function queueIncidentCall(
  path: string,
  body: Record<string, unknown>,
  label: string,
): Promise<void> {
  const requestId = await createGateId();
  await getGateDatabase()?.transaction((transaction) =>
    outboxRepository.enqueueRequest(transaction, {
      id: requestId,
      method: "POST",
      path,
      body,
      dependsOn: [],
      label,
      createdAt: new Date(trustedNow()).toISOString(),
    }),
  );
  requestSyncAfterAction();
}

/** `SosIncoming` is on screen: `POST /guard/incidents/{id}/seen`, queued. */
export async function markIncomingSosSeen(incidentId: string): Promise<void> {
  const guardId = sessionRepository.current()?.guardId ?? null;
  await queueIncidentCall(
    OUTBOX_PATHS.incidentSeen,
    { incidentId, ...(guardId === null ? {} : { guardId }) },
    copy.outbox.sosSeen,
  );
}

/** "On the way": `POST /guard/incidents/{id}/response`, queued. */
export async function respondOnTheWay(incidentId: string): Promise<void> {
  await queueIncidentCall(
    OUTBOX_PATHS.incidentResponse,
    { incidentId, response: "ON_THE_WAY" },
    copy.outbox.sosOnTheWay,
  );
}

/** "Seen", or the alert ended: the incoming alert leaves the screen for good. */
export async function dismissIncomingSos(incidentId: string): Promise<void> {
  stopVibration();
  await getGateDatabase()?.transaction((transaction) =>
    transaction.execute(
      `UPDATE sos_alerts SET state = 'CLOSED'
       WHERE direction = 'INCOMING' AND (id = ? OR incident_id = ?)
         AND state NOT IN ('CANCELLED', 'CLOSED')`,
      [incidentId, incidentId],
    ),
  );
}

/** The outgoing alert's final screen was left: it no longer reopens 93. */
export async function acknowledgeSosEnded(alertId: string): Promise<void> {
  await getGateDatabase()?.transaction((transaction) =>
    transaction.execute(
      "UPDATE sos_alerts SET state = 'CLOSED' WHERE id = ? AND state = 'FAILED'",
      [alertId],
    ),
  );
}
