import { AppState } from "react-native";
import { environment } from "../../app/env";
import { currentDeviceToken } from "../../data/api/guardApi";
import {
  type RealtimeConnection,
  type RealtimeEnvelope,
  canUseRealtime,
  openRealtimeConnection,
} from "../../data/realtime/stompClient";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { metaRepository } from "../../data/repositories/metaRepository";
import { useRealtimeStore } from "../../state/realtimeStore";
import { signOutAfterPinReset } from "../session/forcedSignOut";
import { adoptPlatformLock } from "../session/lockoutService";
import {
  type SosMessage,
  receiveIncidentClosed,
  receiveSosRaised,
  receiveSosUpdated,
  refreshSos,
} from "../sos/sosService";
import { onSyncHint, requestSync } from "../sync/syncEngine";
import { applyServerWalkIn, refreshOpenWalkIns } from "../walkin/walkInService";
import { publishHostAnswer } from "./hostAnswers";

/**
 * Realtime messages for this gate phone (SYSTEM_DESIGN section 6.6), from
 * the STOMP topic `/topic/gate-devices/{deviceId}` or, when the socket is
 * down, from a push data message with the same meaning. Both paths end in
 * `handleRealtimeMessage`, so a message means the same however it arrived.
 *
 * Every message is only a hint: the truth is pulled by sync or by the
 * request's own endpoint, so a lost or repeated message does no harm.
 */
type Transport = "realtimeHint" | "pushHint";

/** Push data messages name their type in upper case (`SYNC_HINT`). */
const TYPE_BY_PUSH_NAME: Record<string, string> = {
  SYNC_HINT: "sync.hint",
  SOS_RAISED: "sos.raised",
  DEVICE_REVOKED: "device.revoked",
  GUARD_SIGNED_OUT: "guard.signed_out",
};

/** Set by the engine: the last upload of the outbox, then the wipe. */
let onDeviceRevoked: () => void = () => undefined;

export function setDeviceRevokedHandler(handler: () => void): void {
  onDeviceRevoked = handler;
}

function textOf(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function sosMessageOf(data: Record<string, unknown>): SosMessage | null {
  const incidentId = textOf(data.incidentId) ?? textOf(data.id);
  if (incidentId === null) {
    return null;
  }
  return {
    incidentId,
    // `sosType` on both transports: a push uses `type` for the message name.
    type: textOf(data.sosType) ?? textOf(data.type),
    status: textOf(data.status),
    gateId: textOf(data.gateId),
    gateName: textOf(data.gateName),
    raisedByFirstName: textOf(data.raisedByFirstName) ?? textOf(data.raisedBy),
    ...(Array.isArray(data.recipients)
      ? { recipients: data.recipients as SosMessage["recipients"] }
      : {}),
  };
}

/** Acts on one message. Unknown types are ignored: newer platforms may send more. */
export function handleRealtimeMessage(
  type: string,
  data: Record<string, unknown>,
  transport: Transport,
): void {
  switch (TYPE_BY_PUSH_NAME[type] ?? type) {
    case "sync.hint":
      // `{cause}`: what changed. The hint carries no cursor, so every hint
      // asks for a cycle (the engine collapses hints that arrive together).
      onSyncHint(transport);
      return;
    case "pass.host_answer": {
      const passId = textOf(data.passId);
      if (
        passId !== null &&
        (data.answer === "ALLOWED" || data.answer === "DECLINED")
      ) {
        publishHostAnswer(passId, data.answer);
      }
      // An allow also changes the pass: it arrives through sync.
      void requestSync(transport);
      return;
    }
    case "walkin.updated": {
      const walkInRequestId = textOf(data.id) ?? textOf(data.walkInRequestId);
      if (walkInRequestId !== null) {
        void applyServerWalkIn({ ...data, id: walkInRequestId });
      }
      return;
    }
    case "sos.raised": {
      const message = sosMessageOf(data);
      if (message !== null) {
        void receiveSosRaised(message);
      }
      return;
    }
    case "sos.updated": {
      const message = sosMessageOf(data);
      if (message !== null) {
        void receiveSosUpdated(message);
      }
      return;
    }
    case "incident.closed": {
      const incidentId = textOf(data.incidentId) ?? textOf(data.id);
      if (incidentId !== null) {
        void receiveIncidentClosed(incidentId);
      }
      return;
    }
    case "announcement.new":
      void requestSync(transport);
      return;
    case "device.revoked":
      // One last upload of the outbox, then the wipe.
      onDeviceRevoked();
      return;
    case "device.locked":
      // The platform's lock, also answered as `429 DEVICE_LOCKED` to the
      // call that caused it.
      void adoptPlatformLock(textOf(data.lockedUntil) ?? undefined);
      return;
    case "guard.signed_out":
      // `{guardId, reason: PIN_RESET or GUARD_REMOVED}`.
      void signOutAfterPinReset(textOf(data.guardId), textOf(data.reason));
      return;
    default:
  }
}

/** `https://host/api/v1` → `wss://host/ws`. */
export function realtimeUrl(apiUrl: string): string | null {
  const urlParts = /^(https?):\/\/([^/]+)/i.exec(apiUrl);
  if (urlParts === null) {
    return null;
  }
  const scheme = urlParts[1]?.toLowerCase() === "http" ? "ws" : "wss";
  return `${scheme}://${urlParts[2]}/ws`;
}

let connection: RealtimeConnection | null = null;
let appStateSubscription: { remove(): void } | null = null;
let hasConnectedBefore = false;

function handleEnvelope(envelope: RealtimeEnvelope): void {
  handleRealtimeMessage(envelope.type, envelope.data, "realtimeHint");
}

function handleConnected(): void {
  useRealtimeStore.getState().setConnected(true);
  if (hasConnectedBefore) {
    // Whatever was said while the socket was down: sync, and ask again
    // about everything this phone is waiting on.
    void requestSync("realtimeHint");
  }
  hasConnectedBefore = true;
  refreshOpenWalkIns();
  const activeAlert = gateDesk.activeSosAlert();
  if (activeAlert !== null) {
    void refreshSos(activeAlert.id);
  }
}

/**
 * Connects when the phone is enrolled and the engine can run the STOMP
 * client; otherwise the 60 second poll and push are the transport. Safe to
 * call again.
 */
export function startRealtime(): void {
  const deviceId = metaRepository.get("device_id");
  const url = environment.wsUrl ?? realtimeUrl(environment.apiUrl);
  if (
    connection !== null ||
    deviceId === null ||
    url === null ||
    !canUseRealtime()
  ) {
    return;
  }
  try {
    connection = openRealtimeConnection({
      url,
      topic: `/topic/gate-devices/${deviceId}`,
      readDeviceToken: currentDeviceToken,
      onMessage: handleEnvelope,
      onConnected: handleConnected,
      onDisconnected: () => useRealtimeStore.getState().setConnected(false),
    });
  } catch {
    connection = null;
    return;
  }
  appStateSubscription ??= AppState.addEventListener("change", (appState) => {
    if (appState === "active" && !useRealtimeStore.getState().isConnected) {
      // The socket may have died in the background: a foreground sync
      // already runs; open requests are asked about again.
      refreshOpenWalkIns();
    }
  });
}

export function stopRealtime(): void {
  connection?.close();
  connection = null;
  hasConnectedBefore = false;
  appStateSubscription?.remove();
  appStateSubscription = null;
  useRealtimeStore.getState().setConnected(false);
}
