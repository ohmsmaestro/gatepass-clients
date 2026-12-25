/** Screens 90 and 91: the incident report and its receipt. */
import { GuardIncident } from "./screens/GuardIncident";
import { IncidentSent } from "./screens/IncidentSent";

/** Route name → screen, for the routes this feature has built. */
export const incidentScreens = {
  GuardIncident,
  IncidentSent,
} as const;
