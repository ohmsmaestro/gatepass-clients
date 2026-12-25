import { addDaysToDayKey, lagosDayKey, lagosMinutesOfDay } from "@gatepass/core";
import type { Schema } from "@gatepass/api-client";
import type { CreatePassRequest } from "./passForm";
import { type PassWindow, partsToWindow } from "./passWindow";

export type EventMode = Schema<"TenantPassEventInput">["mode"];

/** One name on the guest list of an event being made. */
export interface EventGuestDraft {
  name: string;
  /** Empty when the guest is not driving. */
  plate: string;
  /** Everyone arriving under this name, the named guest included. */
  partySize: number;
}

/** What the event pass form (25) holds. */
export interface EventFormValues {
  name: string;
  /** Lagos day, `YYYY-MM-DD`. */
  dayKey: string;
  fromMinutes: number;
  /** At or before `fromMinutes` means the event ends the next day. */
  untilMinutes: number;
  guestLimit: number;
  mode: EventMode;
  guestsDriving: boolean;
}

export const MINIMUM_GUEST_LIMIT = 2;
export const DEFAULT_GUEST_LIMIT = 25;
/** "+5" on 26 raises the limit by this many. */
export const GUEST_LIMIT_STEP = 5;
export const MAXIMUM_GUEST_PARTY_SIZE = 9;
export const EVENT_NAME_MAXIMUM_LENGTH = 60;

const MINUTES_PER_HOUR = 60;
const DEFAULT_START_MINUTES = 16 * MINUTES_PER_HOUR;
const DEFAULT_END_MINUTES = 23 * MINUTES_PER_HOUR;

/** The guest limit kept between 2 and the estate's cap. */
export function clampGuestLimit(
  guestLimit: number,
  guestsPerEvent: number | undefined,
): number {
  const maximum = guestsPerEvent ?? Math.max(guestLimit, DEFAULT_GUEST_LIMIT);
  return Math.max(MINIMUM_GUEST_LIMIT, Math.min(guestLimit, maximum));
}

/**
 * The form as it opens: 4:00 – 11:00 pm (the design's sample hours) today,
 * or tomorrow once today's start has passed; 25 guests or the estate's cap
 * when that is lower; anyone with the code; guests are driving.
 */
export function initialEventFormValues(
  now: Date,
  options?: { name?: string; guestsPerEvent?: number },
): EventFormValues {
  const todayKey = lagosDayKey(now);
  return {
    name: options?.name ?? "",
    dayKey:
      lagosMinutesOfDay(now) < DEFAULT_START_MINUTES
        ? todayKey
        : addDaysToDayKey(todayKey, 1),
    fromMinutes: DEFAULT_START_MINUTES,
    untilMinutes: DEFAULT_END_MINUTES,
    guestLimit: clampGuestLimit(DEFAULT_GUEST_LIMIT, options?.guestsPerEvent),
    mode: "OPEN_CODE",
    guestsDriving: true,
  };
}

/** The window of the event; `null` when the day is not a real calendar day. */
export function eventWindow(values: EventFormValues): PassWindow | null {
  return partsToWindow({
    dayKey: values.dayKey,
    fromMinutes: values.fromMinutes,
    untilMinutes: values.untilMinutes,
  });
}

/** Everyone on the list, counting the people each name brings. */
export function guestListPeopleCount(
  guests: readonly EventGuestDraft[],
): number {
  return guests.reduce(
    (peopleCount, guest) => peopleCount + guest.partySize,
    0,
  );
}

/** `POST /tenant/passes` body of an event pass (`type: EVENT`, `event{…}`). */
export function createEventPassRequest(
  values: EventFormValues,
  window: PassWindow,
  guests: readonly EventGuestDraft[],
  noteForGate: string,
): CreatePassRequest {
  const trimmedNote = noteForGate.trim();
  return {
    type: "EVENT",
    partySize: 1,
    validFrom: window.validFrom.toISOString(),
    validUntil: window.validUntil.toISOString(),
    ...(trimmedNote ? { noteForGate: trimmedNote } : {}),
    event: {
      name: values.name.trim(),
      guestLimit: values.guestLimit,
      mode: values.mode,
      guestsDriving: values.guestsDriving,
      ...(values.mode === "GUEST_LIST"
        ? {
            guests: guests.map((guest) => ({
              name: guest.name.trim(),
              partySize: guest.partySize,
              ...(guest.plate.trim() ? { plate: guest.plate.trim() } : {}),
            })),
          }
        : {}),
    },
  };
}

/** "Live" while the window is open, "Upcoming" before it, "Ended" after or once ended. */
export function eventPhase(
  pass: {
    status: string;
    validFrom: string;
    validUntil: string;
    event?: { endedAt?: string | null };
  },
  now: Date,
): "upcoming" | "live" | "ended" {
  if (
    pass.event?.endedAt ||
    pass.status === "ENDED" ||
    // An event the host ended is stored as used (SYSTEM_DESIGN 6.4).
    pass.status === "USED" ||
    pass.status === "REVOKED" ||
    pass.status === "EXPIRED" ||
    Date.parse(pass.validUntil) <= now.getTime()
  ) {
    return "ended";
  }
  return Date.parse(pass.validFrom) > now.getTime() ? "upcoming" : "live";
}
