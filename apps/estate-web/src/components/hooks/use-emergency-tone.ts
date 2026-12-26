import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getNotificationPreferencesApi } from "@/api/notification-preferences";
import { useFetcher } from "@/components/hooks/use-fetcher";
import LiveCountsContext from "@/context/live-counts-context";
import {
  isAlertToneMuted,
  setAlertToneMuted,
  startAlertTone,
  stopAlertTone,
  subscribeToAlertToneMute,
} from "@/utils/functions/alert-tone";

const NO_PARAMETERS = {};
const PREFERENCE_CACHE_TAGS: readonly string[] = ["notification-preferences"];
const EMERGENCY_EVENT_TYPE = "SOS_RAISED";

/**
 * Plays the emergency alert tone (EST-017): when an emergency alert opens
 * while the console is open, a short two-note call repeats until this
 * user has seen the alert (`isEmergencyUnseen` turns false), the alert is
 * closed, or the tone is muted. An alert that was already open when the
 * console loaded does not ring; the banner and the tab title show it.
 *
 * Two settings silence it: the person's own notification preference
 * "Emergency alerts from a gate → In the console" (205 · Settings —
 * Notification preferences) when it is off, and "Mute" in the top bar,
 * which lasts for this tab.
 */
export function useEmergencyTone(isEmergencyUnseen: boolean) {
  const { activeEmergency, hasLoadedCounts } = LiveCountsContext.useContainer();
  const emergencyIncidentId = activeEmergency?.incidentId ?? null;
  /** `undefined` until the counts were read once. */
  const knownIncidentId = useRef<string | null | undefined>(undefined);
  const [newIncidentId, setNewIncidentId] = useState<string | null>(null);

  const preferencesRequest = useFetcher(
    getNotificationPreferencesApi,
    NO_PARAMETERS,
    [],
    { cacheKey: "notification-preferences", tags: PREFERENCE_CACHE_TAGS },
  );
  const emergencyPreference = preferencesRequest.response?.find(
    (notificationPreference) =>
      notificationPreference.eventType === EMERGENCY_EVENT_TYPE,
  );
  // Unknown (not loaded, or the row is not sent to this role) counts as on.
  const isConsoleAlertOn = emergencyPreference?.console ?? true;

  useEffect(() => {
    if (!hasLoadedCounts) {
      return;
    }
    if (
      knownIncidentId.current !== undefined &&
      emergencyIncidentId !== null &&
      emergencyIncidentId !== knownIncidentId.current
    ) {
      setNewIncidentId(emergencyIncidentId);
    }
    knownIncidentId.current = emergencyIncidentId;
  }, [hasLoadedCounts, emergencyIncidentId]);

  const shouldRing =
    isEmergencyUnseen &&
    isConsoleAlertOn &&
    emergencyIncidentId !== null &&
    emergencyIncidentId === newIncidentId;

  useEffect(() => {
    if (!shouldRing) {
      return undefined;
    }
    startAlertTone();
    return stopAlertTone;
  }, [shouldRing]);
}

/** The tab's mute setting of the alert tone, and a way to change it. */
export function useAlertToneMute() {
  const isMuted = useSyncExternalStore(
    subscribeToAlertToneMute,
    isAlertToneMuted,
  );
  return { isMuted, setIsMuted: setAlertToneMuted };
}
