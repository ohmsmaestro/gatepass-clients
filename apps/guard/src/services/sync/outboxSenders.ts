import { type Schema, AppError } from "@gatepass/api-client";
import {
  type SignedBody,
  guardApi,
  hasGuardToken,
} from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import {
  type SosRecipient,
  updateSosAlert,
} from "../../data/repositories/gateDesk";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { sessionRepository } from "../../data/repositories/sessionRepository";
import { copy } from "../../i18n/en";
import { useGuardSessionStore } from "../../state/guardSessionStore";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { loadDeviceCrypto } from "../crypto/ed25519";
import { base64ToBytes, bytesToBase64Url } from "../crypto/encoding";
import { uploadMedia } from "../media/mediaService";
import { applySyncChange } from "./applySyncChanges";

/**
 * How each kind of queued request is sent (SYSTEM_DESIGN section 6.3). The
 * `Idempotency-Key` is always the row id, so a request that was sent
 * straight away and is sent again by the sync engine is answered with the
 * same result. The stored `path` is the route without ids; the ids travel
 * in the stored body.
 */
export const OUTBOX_PATHS = {
  shiftStart: "/guard/shift/start",
  handover: "/guard/shift/handover",
  incident: "/guard/incidents",
  sos: "/guard/sos",
  sosCancel: "/guard/sos/cancel",
  walkInAdmit: "/guard/walk-ins/admit",
  walkInTurnAway: "/guard/walk-ins/turn-away",
  walkInCancel: "/guard/walk-ins/cancel",
  callOutcome: "/guard/calls/outcome",
  incidentSeen: "/guard/incidents/seen",
  incidentResponse: "/guard/incidents/response",
} as const;

/** Requests the device token can carry, signed, when no guard holds a token. */
export function canSendWithDeviceToken(path: string): boolean {
  return path === OUTBOX_PATHS.sos || path === OUTBOX_PATHS.incidentSeen;
}

/** `409 INVALID_STATE_TRANSITION` on a retried walk-in call: already done (G-14). */
export function isAlreadyDone(path: string, thrownValue: unknown): boolean {
  return (
    thrownValue instanceof AppError &&
    (thrownValue.code === "INVALID_STATE_TRANSITION" ||
      thrownValue.code === "WALKIN_ALREADY_DECIDED") &&
    (path === OUTBOX_PATHS.walkInAdmit ||
      path === OUTBOX_PATHS.walkInTurnAway ||
      path === OUTBOX_PATHS.walkInCancel ||
      path === OUTBOX_PATHS.callOutcome ||
      path === OUTBOX_PATHS.sosCancel)
  );
}

function textOf(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function unsupported(): AppError {
  return new AppError({
    code: "OUTBOX_REQUEST_UNSUPPORTED",
    message: "This build cannot send this queued request.",
    status: 400,
  });
}

/** Signs a body with the device key; `null` when the phone has no key. */
async function signBody(body: unknown): Promise<SignedBody | null> {
  const deviceSecrets = await deviceKeyStore.readDeviceSecrets();
  const devicePrivateKey = deviceSecrets
    ? base64ToBytes(deviceSecrets.devicePrivateKey)
    : null;
  if (devicePrivateKey === null) {
    return null;
  }
  const deviceCrypto = await loadDeviceCrypto();
  const bodyText = JSON.stringify(body);
  return {
    body: bodyText,
    headers: {
      "X-Device-Signature": bytesToBase64Url(
        deviceCrypto.sign(bodyText, devicePrivateKey),
      ),
      "X-Device-Signature-Alg": "ed25519",
    },
  };
}

function toRecipients(
  recipients: readonly Schema<"GuardSosRecipient">[],
): SosRecipient[] {
  return recipients.map((recipient) => ({
    name: recipient.name,
    role: recipient.role,
    delivered: recipient.delivered,
    seen: recipient.seen,
    response: recipient.response ?? "NONE",
    note: recipient.note ?? null,
  }));
}

/** Stores what the platform says about an alert this phone knows. */
export async function storeSosAnswer(
  alertId: string,
  answer: Schema<"GuardSosAlert">,
): Promise<void> {
  await getGateDatabase()?.transaction((transaction) =>
    updateSosAlert(transaction, alertId, {
      state:
        answer.status === "CLOSED"
          ? "CLOSED"
          : answer.status === "CANCELLED"
            ? "CANCELLED"
            : "SENT_DATA",
      incidentId: answer.incidentId,
      reference: answer.reference,
      recipients: toRecipients(answer.recipients),
    }),
  );
}

/**
 * `POST /guard/sos` for a stored alert: with the guard token when there is
 * one, otherwise with the device token and the body signed by the device
 * key (the guard signed in offline). The alert row is updated on success.
 */
export async function deliverSos(
  alertId: string,
): Promise<Schema<"GuardSosAlert">> {
  const alert = gateDesk.sosAlert(alertId);
  if (alert === null) {
    throw unsupported();
  }
  const body: Schema<"GuardSendSosRequest"> = {
    type: alert.type,
    holdMs: alert.holdMilliseconds,
  };
  let signed: SignedBody | null = null;
  if (!hasGuardToken()) {
    signed = await signBody(
      alert.guardId === null ? body : { ...body, guardId: alert.guardId },
    );
    if (signed === null) {
      throw unsupported();
    }
  }
  const answer = await guardApi.sendSos(alert.id, body, signed);
  await storeSosAnswer(alert.id, answer);
  return answer;
}

async function sendIncident(
  requestId: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  // Attachments first: the report names their file ids.
  const photoMediaId = textOf(body.photoMediaId);
  const voiceMediaId = textOf(body.voiceMediaId);
  const photoFileId =
    photoMediaId === null ? null : await uploadMedia(photoMediaId);
  const voiceNoteFileId =
    voiceMediaId === null ? null : await uploadMedia(voiceMediaId);
  const report = await guardApi.reportIncident(requestId, {
    type: body.type as Schema<"GuardReportIncidentRequest">["type"],
    ...(textOf(body.involved) === null
      ? {}
      : { involved: body.involved as string }),
    ...(textOf(body.description) === null
      ? {}
      : { description: body.description as string }),
    ...(textOf(body.visitId) === null
      ? {}
      : { visitId: body.visitId as string }),
    ...(photoFileId === null ? {} : { photoFileId }),
    ...(voiceNoteFileId === null ? {} : { voiceNoteFileId }),
  });
  // "INC-0412 · sent to estate office": the log row gains the reference.
  await getGateDatabase()?.transaction((transaction) =>
    transaction.execute("UPDATE shift_log SET detail = ? WHERE event_id = ?", [
      copy.shiftLog.incidentDetail(report.reference),
      requestId,
    ]),
  );
  return report;
}

/** Sends one queued request. Throws `AppError` as the platform answered. */
export async function sendOutboxRequest(
  requestId: string,
  path: string,
  body: Record<string, unknown>,
  sessionToken: string | null,
): Promise<unknown> {
  switch (path) {
    case OUTBOX_PATHS.shiftStart: {
      const shiftId = typeof body.shiftId === "string" ? body.shiftId : null;
      const startedShift = await guardApi.startShift(requestId, shiftId);
      const session = sessionRepository.current();
      if (session !== null && session.state === "ON_SHIFT") {
        const confirmedSession = { ...session, shiftId: startedShift.id };
        await getGateDatabase()?.transaction((transaction) =>
          sessionRepository.save(transaction, confirmedSession),
        );
        if (
          useGuardSessionStore.getState().session?.guardId === session.guardId
        ) {
          useGuardSessionStore.getState().setSession(confirmedSession);
        }
      }
      return startedShift;
    }
    case OUTBOX_PATHS.handover:
      return guardApi.handOverShift(
        requestId,
        body as Schema<"GuardHandoverRequest">,
        sessionToken,
      );
    case OUTBOX_PATHS.incident:
      return sendIncident(requestId, body);
    case OUTBOX_PATHS.sos:
      return deliverSos(textOf(body.alertId) ?? requestId);
    case OUTBOX_PATHS.sosCancel: {
      const alert = gateDesk.sosAlert(textOf(body.alertId) ?? "");
      if (alert === null || alert.incidentId === null) {
        // The alert never reached the platform: there is nothing to cancel.
        return null;
      }
      return guardApi.cancelSos(requestId, alert.incidentId);
    }
    case OUTBOX_PATHS.walkInAdmit: {
      const visit = await guardApi.admitWalkIn(
        requestId,
        textOf(body.walkInRequestId) ?? "",
        textOf(body.plate),
      );
      await getGateDatabase()?.transaction((transaction) =>
        applySyncChange(transaction, {
          collection: "visitsInside",
          op: "UPSERT",
          record: visit,
        } as Schema<"GuardSyncChange">),
      );
      return visit;
    }
    case OUTBOX_PATHS.walkInTurnAway:
      return guardApi.turnAwayWalkIn(
        requestId,
        textOf(body.walkInRequestId) ?? "",
      );
    case OUTBOX_PATHS.walkInCancel:
      return guardApi.cancelWalkIn(
        requestId,
        textOf(body.walkInRequestId) ?? "",
      );
    case OUTBOX_PATHS.callOutcome:
      return guardApi.recordCallOutcome(
        requestId,
        textOf(body.callId) ?? "",
        body.outcome as Schema<"GuardCallOutcome">,
      );
    case OUTBOX_PATHS.incidentSeen: {
      const incidentId = textOf(body.incidentId) ?? "";
      if (hasGuardToken()) {
        return guardApi.markIncidentSeen(incidentId, {}, null);
      }
      const seen =
        textOf(body.guardId) === null
          ? {}
          : { guardId: body.guardId as string };
      const signed = await signBody(seen);
      if (signed === null) {
        throw unsupported();
      }
      return guardApi.markIncidentSeen(incidentId, seen, signed);
    }
    case OUTBOX_PATHS.incidentResponse:
      return guardApi.respondToIncident(textOf(body.incidentId) ?? "", {
        response:
          body.response as Schema<"GuardIncidentResponseRequest">["response"],
        ...(textOf(body.note) === null ? {} : { note: body.note as string }),
      });
    default:
      throw unsupported();
  }
}
