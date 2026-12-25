import type { Schema } from "@gatepass/api-client";
import { copy } from "../../../copy/en";
import {
  type PassWindow,
  DEFAULT_DELIVERY_WINDOW_MINUTES,
  MINIMUM_PARTY_SIZE,
  defaultGuestWindow,
  deliveryWindow,
  startOfWindow,
} from "./passWindow";
import type { Pass, PassType } from "./passView";

export type CreatePassRequest = Schema<"TenantCreatePassRequest">;
export type UpdatePassRequest = Schema<"TenantUpdatePassRequest">;

export const NAME_MAXIMUM_LENGTH = 60;
export const NOTE_MAXIMUM_LENGTH = 140;

/** What the New pass sheet (19) holds while it is open. */
export interface PassFormValues {
  type: PassType;
  /** Guest, rider or company, staff or event name, as typed. */
  name: string;
  /** Guest passes: the chosen window. */
  window: PassWindow;
  /** Delivery passes: how long from the moment the pass is made. */
  deliveryWindowMinutes: number;
  partySize: number;
  noteForGate: string;
}

export function initialPassFormValues(
  now: Date,
  options?: { type?: PassType; name?: string },
): PassFormValues {
  return {
    type: options?.type ?? "GUEST",
    name: options?.name ?? "",
    window: defaultGuestWindow(now),
    deliveryWindowMinutes: DEFAULT_DELIVERY_WINDOW_MINUTES,
    partySize: MINIMUM_PARTY_SIZE,
    noteForGate: "",
  };
}

/** The sheet filled from an existing pass (edit mode). */
export function passFormValuesFromPass(pass: Pass): PassFormValues {
  return {
    type: pass.type,
    name: pass.guestName ?? pass.company ?? pass.event?.name ?? "",
    window: {
      validFrom: new Date(pass.validFrom),
      validUntil: new Date(pass.validUntil),
    },
    deliveryWindowMinutes: DEFAULT_DELIVERY_WINDOW_MINUTES,
    partySize: pass.partySize,
    noteForGate: pass.noteForGate ?? "",
  };
}

/** The error under the name field, or `undefined` when the name is fine. */
export function nameProblem(values: PassFormValues): string | undefined {
  const trimmedName = values.name.trim();
  if (trimmedName.length > NAME_MAXIMUM_LENGTH) {
    return copy.passes.newPass.nameTooLong;
  }
  if (trimmedName.length === 0 && values.type !== "DELIVERY") {
    return copy.passes.newPass.nameMissing[values.type];
  }
  return undefined;
}

export function noteProblem(values: PassFormValues): string | undefined {
  return values.noteForGate.trim().length > NOTE_MAXIMUM_LENGTH
    ? copy.passes.newPass.noteTooLong
    : undefined;
}

/**
 * `POST /tenant/passes` body for a guest or delivery pass. A delivery
 * window starts at `now`; the entry rule is left to the platform's default
 * for the type (single entry).
 */
export function createPassRequest(
  values: PassFormValues,
  now: Date,
): CreatePassRequest {
  const window =
    values.type === "DELIVERY"
      ? deliveryWindow(now, values.deliveryWindowMinutes)
      : values.window;
  const trimmedName = values.name.trim();
  const trimmedNote = values.noteForGate.trim();
  return {
    type: values.type,
    partySize: values.partySize,
    validFrom: startOfWindow(window, now).toISOString(),
    validUntil: window.validUntil.toISOString(),
    ...(trimmedName
      ? values.type === "DELIVERY"
        ? { company: trimmedName }
        : { guestName: trimmedName }
      : {}),
    ...(trimmedNote ? { noteForGate: trimmedNote } : {}),
  };
}

/** `PATCH /tenant/passes/{id}` body: only what the sheet changed (time, note). */
export function updatePassRequest(
  values: PassFormValues,
  pass: Pass,
): UpdatePassRequest {
  const changes: UpdatePassRequest = {};
  const validFrom = values.window.validFrom.toISOString();
  const validUntil = values.window.validUntil.toISOString();
  if (Date.parse(pass.validFrom) !== values.window.validFrom.getTime()) {
    changes.validFrom = validFrom;
  }
  if (Date.parse(pass.validUntil) !== values.window.validUntil.getTime()) {
    changes.validUntil = validUntil;
  }
  const trimmedNote = values.noteForGate.trim();
  if ((pass.noteForGate ?? "") !== trimmedNote) {
    changes.noteForGate = trimmedNote.length > 0 ? trimmedNote : null;
  }
  return changes;
}

export function hasChanges(changes: UpdatePassRequest): boolean {
  return Object.keys(changes).length > 0;
}
