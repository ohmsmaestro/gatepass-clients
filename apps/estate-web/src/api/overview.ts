import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type {
  NavigationCounts,
  SetupChecklist,
} from "@/api/interfaces/overview";

/** The artboard's checklist (159 · Let's set up Palm Estate): 2 of 6 done. */
const DESIGN_PREVIEW_SETUP_CHECKLIST: SetupChecklist = {
  steps: [
    { key: "GATES", done: true, count: 3, total: null },
    { key: "GATE_PHONES", done: true, count: 3, total: 3 },
    { key: "GUARDS", done: false, count: 0, total: null },
    { key: "ROSTER", done: false, count: 0, total: null },
    { key: "UNITS", done: false, count: 0, total: null },
    { key: "LANDLORDS", done: false, count: 0, total: null },
  ],
  done: 2,
  total: 6,
};

/** The counts drawn on the artboards (160 · Overview, 163 · Sign-out confirm). */
const DESIGN_PREVIEW_NAVIGATION_COUNTS: NavigationCounts = {
  openIncidents: 2,
  rosterGaps: 1,
  landlordInvites: 3,
  unreadNotifications: 4,
};

/** Setup progress of the active estate, computed by the platform from data. */
function getSetupChecklistApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(DESIGN_PREVIEW_SETUP_CHECKLIST);
  }
  return handleRequest<SetupChecklist>(() =>
    clientRequest().get("estate/setup-checklist"),
  );
}

/** A count is present only for a role that holds its area. */
function getNavigationCountsApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(DESIGN_PREVIEW_NAVIGATION_COUNTS);
  }
  return handleRequest<NavigationCounts>(() =>
    clientRequest().get("estate/nav-counts"),
  );
}

export { getSetupChecklistApi, getNavigationCountsApi };
