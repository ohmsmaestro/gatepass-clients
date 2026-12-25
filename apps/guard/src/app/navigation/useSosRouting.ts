import { useEffect } from "react";
import { useLiveQuery } from "../../data/db/useLiveQuery";
import { gateDesk } from "../../data/repositories/gateDeskRepository";
import { navigationRef } from "./navigationRef";

const READY_RETRY_MILLISECONDS = 300;

/**
 * Opens `SosIncoming` over whatever is on screen when another gate's
 * emergency alert is stored (`sos.raised`, or push `SOS_RAISED`).
 */
export function useIncomingSosRouting(): void {
  const incomingIncidentId = useLiveQuery(
    ["sos_alerts"],
    () => gateDesk.incomingSosAlert()?.id ?? null,
  );
  useEffect(() => {
    if (incomingIncidentId === null) {
      return;
    }
    function open() {
      if (!navigationRef.isReady()) {
        return false;
      }
      if (navigationRef.getCurrentRoute()?.name !== "SosIncoming") {
        navigationRef.navigate("SosIncoming", {
          incidentId: incomingIncidentId,
        });
      }
      return true;
    }
    if (open()) {
      return;
    }
    // An alert that was waiting at start-up: the container is not ready yet.
    const timer = setInterval(() => {
      if (open()) {
        clearInterval(timer);
      }
    }, READY_RETRY_MILLISECONDS);
    return () => clearInterval(timer);
  }, [incomingIncidentId]);
}

/** The id of the alert this phone raised and has not ended, for `sosActive`. */
export function useActiveSosAlertId(): string | null {
  return useLiveQuery(
    ["sos_alerts"],
    () => gateDesk.activeSosAlert()?.id ?? null,
  );
}
