import { reopenIncidentApi } from "@/api/incidents";
import type { IncidentCloseResponse } from "@/api/interfaces/incidents";
import {
  NotifyError,
  NotifySuccess,
  NotifySuccessWithAction,
} from "@/components/toast/toast";
import {
  announceIncidentChange,
  incidentClosedMessage,
} from "@/utils/functions/incidents";
import { track } from "@/utils/functions/track";

/** "Undo" is offered for 10 seconds (estate SYSTEM_DESIGN section 12). */
const UNDO_WINDOW_MILLISECONDS = 10 * 1000;
/** A toast shorter than this could not be read, let alone pressed. */
const SHORTEST_TOAST_MILLISECONDS = 3 * 1000;

/** How long "Undo" stays: until the platform's window ends, 10 s at most. */
function undoDuration(undoUntil: string | undefined): number {
  if (!undoUntil) {
    return UNDO_WINDOW_MILLISECONDS;
  }
  const timeLeft = new Date(undoUntil).getTime() - Date.now();
  return Math.min(
    UNDO_WINDOW_MILLISECONDS,
    Math.max(SHORTEST_TOAST_MILLISECONDS, timeLeft),
  );
}

/**
 * 171 · Incidents — incident closed: "INC-0413 closed · Musa, Mr Bayo and
 * Ibrahim were told" with "Undo". The close is already made; "Undo" is a
 * real reopen, of the incident and of any linked one closed with it. The
 * toast outlives the page that showed it, so the pages are told through
 * `announceIncidentChange` and `onChanged` (the sidebar's counts).
 */
export function notifyIncidentClosed(
  closeResponse: IncidentCloseResponse,
  onChanged: () => void,
) {
  const { id: incidentId, reference } = closeResponse.incident;

  async function undoClose() {
    const [, error] = await reopenIncidentApi(incidentId);
    if (error) {
      NotifyError(
        error.code === "UNDO_WINDOW_PASSED"
          ? "Too late to undo. Open the incident to change it."
          : `We couldn’t reopen ${reference}. Open the incident to change it.`,
      );
      return;
    }
    track("incident_close_undone", {
      category: closeResponse.incident.category,
    });
    NotifySuccess(`${reference} reopened`);
    announceIncidentChange();
    onChanged();
  }

  NotifySuccessWithAction(
    incidentClosedMessage(reference, closeResponse.told),
    { label: "Undo", onSelect: () => void undoClose() },
    undoDuration(closeResponse.undoUntil),
  );
}
