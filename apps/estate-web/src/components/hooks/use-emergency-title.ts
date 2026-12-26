import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import LiveCountsContext from "@/context/live-counts-context";
import { setDocumentTitlePrefix } from "@/utils/functions/document-title";

/** In front of the tab title while an emergency alert is unseen. */
const EMERGENCY_TITLE_PREFIX = "(!) ";
const INCIDENTS_PATH = "/incidents";

/**
 * Prefixes the browser-tab title with "(!) " from the moment an emergency
 * alert opens until this user has seen it (EST-017, estate SYSTEM_DESIGN
 * 5.5), so an alert is noticed from another tab. "Seen" is opening the
 * alert's page; the prefix also goes when the alert is closed. Answers
 * whether an alert is open and unseen, for the alert tone of the same
 * rule (`useEmergencyTone`).
 */
export function useEmergencyTitle(): boolean {
  const { activeEmergency } = LiveCountsContext.useContainer();
  const { pathname } = useLocation();
  const [seenIncidentId, setSeenIncidentId] = useState<string | null>(null);
  const emergencyIncidentId = activeEmergency?.incidentId ?? null;

  useEffect(() => {
    if (
      emergencyIncidentId &&
      pathname === `${INCIDENTS_PATH}/${emergencyIncidentId}`
    ) {
      setSeenIncidentId(emergencyIncidentId);
    }
  }, [emergencyIncidentId, pathname]);

  const isUnseen =
    emergencyIncidentId !== null && emergencyIncidentId !== seenIncidentId;

  useEffect(() => {
    setDocumentTitlePrefix(isUnseen ? EMERGENCY_TITLE_PREFIX : "");
    return () => setDocumentTitlePrefix("");
  }, [isUnseen]);

  return isUnseen;
}
