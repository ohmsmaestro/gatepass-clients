import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import { previewOverview, readPreviewEmergency } from "./gate-preview";
import { previewOpenIncidentCount } from "./incidents-preview";
import { previewPendingLandlordInviteCount } from "./people-preview";
import type {
  NavigationCounts,
  Overview,
  OverviewRange,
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

/**
 * The counts drawn on the artboards (160 · Overview, 163 · Sign-out
 * confirm). The landlord invites follow the preview's landlords, so the
 * sidebar badge moves when an invite is sent or cancelled.
 */
function designPreviewNavigationCounts(): NavigationCounts {
  const previewEmergency = readPreviewEmergency();
  return {
    openIncidents: previewOpenIncidentCount(),
    rosterGaps: 1,
    landlordInvites: previewPendingLandlordInviteCount(),
    unreadNotifications: 4,
    ...(previewEmergency
      ? {
          activeEmergency: {
            incidentId: previewEmergency.incidentId,
            gateName: previewEmergency.gateName,
          },
        }
      : {}),
  };
}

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
    return designPreviewResponse(designPreviewNavigationCounts());
  }
  return handleRequest<NavigationCounts>(() =>
    clientRequest().get("estate/nav-counts"),
  );
}

/**
 * The dashboard in one read: today's figures, the entries chart for the
 * chosen range, what needs attention, the latest activity, the gates and
 * the collections. A card the role may not see is left out by the platform.
 */
function getOverviewApi({ range }: { range: OverviewRange }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewOverview(range));
  }
  return handleRequest<Overview>(() =>
    clientRequest().get("estate/overview", { params: { range } }),
  );
}

export { getSetupChecklistApi, getNavigationCountsApi, getOverviewApi };
