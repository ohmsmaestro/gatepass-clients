import { create } from "zustand";
import type { EventGuestDraft } from "../model/eventForm";

interface EventGuestDraftState {
  /** The names of the event being made, in the order they were added. */
  guests: EventGuestDraft[];
  /** The guest limit on the form, so the editor can check its total. */
  guestLimit: number;
  setGuestLimit: (guestLimit: number) => void;
  addGuest: (guest: EventGuestDraft) => void;
  removeGuestAt: (position: number) => void;
  clear: () => void;
}

/**
 * The guest list of an event pass that is not created yet, shared by the
 * event form (25) and the guest-list editor: both are routes, and a list
 * does not belong in route parameters. In memory only; saved with the
 * event on create.
 */
export const useEventGuestDraftStore = create<EventGuestDraftState>()(
  (setState) => ({
    guests: [],
    guestLimit: 0,
    setGuestLimit(guestLimit) {
      setState({ guestLimit });
    },
    addGuest(guest) {
      setState((currentState) => ({
        guests: [...currentState.guests, guest],
      }));
    },
    removeGuestAt(position) {
      setState((currentState) => ({
        guests: currentState.guests.filter(
          (_guest, guestPosition) => guestPosition !== position,
        ),
      }));
    },
    clear() {
      setState({ guests: [] });
    },
  }),
);
