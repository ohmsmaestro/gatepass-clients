import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import {
  previewAddIncidentNote,
  previewCloseIncident,
  previewCreateIncident,
  previewIncidentDetail,
  previewIncidentList,
  previewMarkSeen,
  previewReopenIncident,
  previewUpdateIncidentOwner,
} from "./incidents-preview";
import type { PreviewResult } from "./people-preview";
import type {
  Incident,
  IncidentClose,
  IncidentCloseResponse,
  IncidentCreate,
  IncidentDetail,
  IncidentListQuery,
  IncidentListResponse,
  IncidentNoteCreate,
  IncidentOwnerUpdate,
  IncidentTimelineEvent,
} from "@/api/interfaces/incidents";
import { incidentRangeDays } from "@/utils/functions/incidents";

/** Rows a page of the incidents list holds; the platform's default. */
export const INCIDENTS_PAGE_SIZE = 25;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

function incidentPath(incidentId: string): string {
  return `estate/incidents/${encodeURIComponent(incidentId)}`;
}

/**
 * Incidents by tab: open (open and watching), closed (closed and
 * cancelled), and every emergency alert. Gates & incidents roles
 * (`x-roles`). The answer carries the open emergency alert, if any.
 */
function getIncidentsApi(incidentListQuery: IncidentListQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewIncidentList(incidentListQuery));
  }
  const rangeDays = incidentRangeDays(incidentListQuery.range);
  return handleRequest<IncidentListResponse>(() =>
    clientRequest().get("estate/incidents", {
      params: {
        tab: incidentListQuery.tab,
        category: incidentListQuery.category || undefined,
        q: incidentListQuery.search.trim() || undefined,
        from: rangeDays.from,
        to: rangeDays.to,
        page: incidentListQuery.page,
        size: INCIDENTS_PAGE_SIZE,
      },
    }),
  );
}

/** One incident with its timeline, who has seen it and what it links to. */
function getIncidentApi({ incidentId }: { incidentId: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewIncidentDetail(incidentId));
  }
  return handleRequest<IncidentDetail>(() =>
    clientRequest().get(incidentPath(incidentId)),
  );
}

/**
 * Logs an incident from the console (not designed; estate PRD 6.5). An
 * emergency alert cannot be logged here: those come from the gate phones.
 */
function createIncidentApi({
  idempotencyKey,
  ...createRequest
}: IncidentCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateIncident(createRequest));
  }
  return handleRequest<Incident>(() =>
    clientRequest({}, { idempotencyKey }).post(
      "estate/incidents",
      createRequest,
    ),
  );
}

/** Gives the incident to another team member. */
function updateIncidentOwnerApi({
  incidentId,
  version,
  ...updateRequest
}: IncidentOwnerUpdate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewUpdateIncidentOwner(incidentId, updateRequest.ownerUserId),
    );
  }
  return handleRequest<Incident>(() =>
    clientRequest({ headers: { "If-Match": String(version) } }).patch(
      incidentPath(incidentId),
      updateRequest,
    ),
  );
}

/** Adds a note to the timeline; answers the new timeline entry. */
function addIncidentNoteApi({
  incidentId,
  ...noteRequest
}: IncidentNoteCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewAddIncidentNote(incidentId, noteRequest.text),
    );
  }
  return handleRequest<IncidentTimelineEvent>(() =>
    clientRequest().post(`${incidentPath(incidentId)}/notes`, noteRequest),
  );
}

/**
 * Records that the signed-in user has seen an emergency alert: "Respond"
 * on the emergency banner (160 · Overview) and the incident's own page
 * after it has been open for a second. The alert then stops reading
 * "not yet acknowledged" for everyone.
 */
function markIncidentSeenApi(incidentId: string) {
  if (IS_DESIGN_PREVIEW) {
    previewMarkSeen(incidentId);
    return designPreviewResponse<unknown>(null);
  }
  return handleRequest<unknown>(() =>
    clientRequest().post(`${incidentPath(incidentId)}/seen`),
  );
}

/**
 * Closes an incident with an outcome and a note, or keeps it open as
 * watching ("Still a risk"). Everyone who was alerted is told; the answer
 * names them. `INCIDENT_ALREADY_CLOSED` when someone else closed it first.
 */
function closeIncidentApi({ incidentId, ...closeRequest }: IncidentClose) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewCloseIncident({ incidentId, ...closeRequest }),
    );
  }
  return handleRequest<IncidentCloseResponse>(() =>
    clientRequest().post(`${incidentPath(incidentId)}/close`, closeRequest),
  );
}

/**
 * "Undo" within 10 seconds of a close: the incident, and any linked one
 * closed with it, are open again. `UNDO_WINDOW_PASSED` after that.
 */
function reopenIncidentApi(incidentId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewReopenIncident(incidentId));
  }
  return handleRequest<Incident>(() =>
    clientRequest().post(`${incidentPath(incidentId)}/reopen`),
  );
}

export {
  getIncidentsApi,
  getIncidentApi,
  createIncidentApi,
  updateIncidentOwnerApi,
  addIncidentNoteApi,
  markIncidentSeenApi,
  closeIncidentApi,
  reopenIncidentApi,
};
