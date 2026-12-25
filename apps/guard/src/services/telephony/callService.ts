import { type Schema, AppError } from "@gatepass/api-client";
import { guardApi, hasGuardToken } from "../../data/api/guardApi";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { outboxRepository } from "../../data/repositories/outboxRepository";
import {
  type WalkInCallOutcome,
  offlineBridgeDialString,
} from "../../domain/walkin/walkInFlow";
import { copy } from "../../i18n/en";
import { trustedNow } from "../clock/trustedClock";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { createGateId } from "../gate/gateService";
import { OUTBOX_PATHS } from "../sync/outboxSenders";
import { requestSyncAfterAction } from "../sync/syncEngine";
import { applyServerWalkIn, refreshWalkIn } from "../walkin/walkInService";
import { openDialler, openDiallerWithDigits } from "./dial";

/**
 * Calls from the gate (SYSTEM_DESIGN section 10.3). The guard never sees a
 * resident's number: online the platform opens a masked call and answers
 * with the number to dial; with no data the phone dials the estate's voice
 * bridge and keys its own code and the unit's dial code. The estate office
 * and the security lead fall back to the office number in the dialler.
 */
export type CallTarget = Schema<"GuardCallTarget">;

export interface CallRequest {
  target: CallTarget;
  unitId?: string | null;
  /** Which household member, for `HOUSEHOLD`. */
  memberRef?: string | null;
  /** The platform's id of the walk-in the call is about. */
  walkInRequestId?: string | null;
  passId?: string | null;
  incidentId?: string | null;
}

export type PlaceCallOutcome =
  /** The dialler opened. `callId` is set when the platform knows the call. */
  | {
      kind: "dialling";
      callId: string | null;
      via: "masked" | "voiceBridge" | "office";
    }
  /** `CALL_BRIDGE_UNAVAILABLE`, or nothing to dial with. */
  | { kind: "unavailable" }
  /** `WALKIN_ALREADY_DECIDED`: the request screen shows who decided. */
  | { kind: "alreadyDecided" };

function isResidentCall(target: CallTarget): boolean {
  return target === "PRIMARY" || target === "HOUSEHOLD";
}

async function dialOffice(): Promise<PlaceCallOutcome> {
  const officePhone = gateDesk.visitorRules().officePhone;
  if (officePhone === null || !(await openDialler(officePhone))) {
    return { kind: "unavailable" };
  }
  return { kind: "dialling", callId: null, via: "office" };
}

async function dialVoiceBridge(
  unitId: string | null,
): Promise<PlaceCallOutcome> {
  const unit = unitId === null ? null : gateDesk.household(unitId);
  const enrolmentSecrets = await deviceKeyStore
    .readEnrolmentSecrets()
    .catch(() => null);
  const bridgeNumber =
    gateDesk.visitorRules().bridgeNumber ?? enrolmentSecrets?.bridgeNumber;
  if (
    unit === null ||
    unit.dialCode === "" ||
    !bridgeNumber ||
    !enrolmentSecrets?.bridgeDeviceCode
  ) {
    return { kind: "unavailable" };
  }
  const hasOpened = await openDiallerWithDigits(
    offlineBridgeDialString(
      bridgeNumber,
      enrolmentSecrets.bridgeDeviceCode,
      unit.dialCode,
    ),
  );
  return hasOpened
    ? { kind: "dialling", callId: null, via: "voiceBridge" }
    : { kind: "unavailable" };
}

/** Whether a resident of the unit can be called with no data connection. */
export async function canCallWithoutData(
  unitId: string | null,
): Promise<boolean> {
  const unit = unitId === null ? null : gateDesk.household(unitId);
  const enrolmentSecrets = await deviceKeyStore
    .readEnrolmentSecrets()
    .catch(() => null);
  return (
    unit !== null &&
    unit.dialCode !== "" &&
    Boolean(
      gateDesk.visitorRules().bridgeNumber ?? enrolmentSecrets?.bridgeNumber,
    ) &&
    Boolean(enrolmentSecrets?.bridgeDeviceCode)
  );
}

/** Places a call and opens the dialler. Never throws. */
export async function placeCall(call: CallRequest): Promise<PlaceCallOutcome> {
  if (hasGuardToken()) {
    try {
      const startedCall = await guardApi.startCall(await createGateId(), {
        target: call.target,
        ...(call.unitId ? { unitId: call.unitId } : {}),
        ...(call.memberRef ? { memberRef: call.memberRef } : {}),
        ...(call.walkInRequestId
          ? { walkInRequestId: call.walkInRequestId }
          : {}),
        ...(call.passId ? { passId: call.passId } : {}),
        ...(call.incidentId ? { incidentId: call.incidentId } : {}),
      });
      // The masked number is dialled and never shown or stored.
      return (await openDialler(startedCall.dialNumber))
        ? { kind: "dialling", callId: startedCall.callId, via: "masked" }
        : { kind: "unavailable" };
    } catch (thrownValue) {
      if (thrownValue instanceof AppError && !thrownValue.isNetworkError) {
        if (thrownValue.code === "WALKIN_ALREADY_DECIDED") {
          if (call.walkInRequestId) {
            await refreshWalkIn(call.walkInRequestId);
          }
          return { kind: "alreadyDecided" };
        }
        if (isResidentCall(call.target)) {
          // `CALL_BRIDGE_UNAVAILABLE` and the like: "Can’t place the call".
          return { kind: "unavailable" };
        }
      }
    }
  }
  return isResidentCall(call.target)
    ? dialVoiceBridge(call.unitId ?? null)
    : dialOffice();
}

/**
 * "No answer", "Approved" or "Resident said no" for a call the platform
 * knows: sent now when it can be, otherwise queued, so the outcome is never
 * lost to a drop in signal. The request the answer carries is stored.
 */
export async function recordCallOutcome(
  callId: string,
  outcome: WalkInCallOutcome,
  calleeName: string,
): Promise<void> {
  const requestId = await createGateId();
  try {
    const answer = await guardApi.recordCallOutcome(requestId, callId, outcome);
    if (answer.walkInRequest !== undefined) {
      await applyServerWalkIn(answer.walkInRequest);
    }
    return;
  } catch (thrownValue) {
    if (
      thrownValue instanceof AppError &&
      !thrownValue.isNetworkError &&
      thrownValue.status !== undefined &&
      thrownValue.status < 500
    ) {
      // Already decided or already recorded: nothing left to send.
      return;
    }
  }
  await getGateDatabase()?.transaction((transaction) =>
    outboxRepository.enqueueRequest(transaction, {
      id: requestId,
      method: "POST",
      path: OUTBOX_PATHS.callOutcome,
      body: { callId, outcome },
      dependsOn: [],
      label: copy.outbox.callOutcome(calleeName),
      createdAt: new Date(trustedNow()).toISOString(),
    }),
  );
  requestSyncAfterAction();
}
