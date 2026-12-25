import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type { PreviewResult } from "./people-preview";
import {
  previewCopyLastWeek,
  previewCreateShift,
  previewPublishRoster,
  previewRoster,
  previewRosterCandidates,
  previewRosterPublication,
  previewUnassignShift,
  previewUpdateShift,
} from "./roster-preview";
import type {
  Roster,
  RosterCandidate,
  RosterCandidateQuery,
  RosterCopyResponse,
  RosterPublication,
  RosterPublishResponse,
  RosterQuery,
  Shift,
  ShiftCreateRequest,
  ShiftUpdate,
} from "@/api/interfaces/roster";

/**
 * The shift roster: written only in the console. Every assignment, change
 * or removal is a draft until "Publish roster"; guards read the published
 * roster on the gate phone. Guards roles (`x-roles`).
 */

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/** The grid of one week: slots per gate, drafts, gaps and hours per guard. */
function getRosterApi({ weekStart }: RosterQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewRoster(weekStart));
  }
  return handleRequest<Roster>(() =>
    clientRequest().get("estate/roster", { params: { weekStart } }),
  );
}

/** "Who’s free" for a gate between two instants, with the reason for each. */
function getRosterCandidatesApi(candidateQuery: RosterCandidateQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewRosterCandidates(candidateQuery));
  }
  return handleRequest<RosterCandidate[]>(() =>
    clientRequest().get("estate/roster/candidates", { params: candidateQuery }),
  );
}

/**
 * Fills a slot. `notifyNow` publishes this one shift and texts the guard;
 * otherwise it is a draft. `ROSTER_CONSECUTIVE_HOURS`, `ROSTER_OVERLAP`
 * and `GATE_CLOSED` refuse it; over-hours comes back as a warning.
 */
function createShiftApi(shiftRequest: ShiftCreateRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateShift(shiftRequest));
  }
  return handleRequest<Shift>(() =>
    clientRequest().post("estate/shifts", shiftRequest),
  );
}

/**
 * Moves a planned shift to another guard or other hours. The roster's
 * slots do not carry a `version` yet, so `If-Match` is `*` without one.
 */
function updateShiftApi({ shiftId, version, ...shiftChanges }: ShiftUpdate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewUpdateShift({ shiftId, version, ...shiftChanges }),
    );
  }
  return handleRequest<Shift>(() =>
    clientRequest({
      headers: { "If-Match": version === null ? "*" : String(version) },
    }).patch(`estate/shifts/${encodeURIComponent(shiftId)}`, shiftChanges),
  );
}

/** Takes the guard off a shift: the slot is empty again, as a draft. */
function unassignShiftApi(shiftId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewUnassignShift(shiftId));
  }
  return handleRequest<Shift>(() =>
    clientRequest().delete(`estate/shifts/${encodeURIComponent(shiftId)}`),
  );
}

/**
 * Copies last week's assignments into the empty slots of the given week
 * as drafts; it never overwrites a slot that has a guard.
 */
function copyLastWeekRosterApi(weekStart: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCopyLastWeek(weekStart));
  }
  return handleRequest<RosterCopyResponse>(() =>
    clientRequest().post("estate/roster/copy-last-week", { weekStart }),
  );
}

/**
 * Publishes every draft of the week and texts the guards whose shifts
 * changed. `ROSTER_NOTHING_TO_PUBLISH` when there is no draft.
 */
function publishRosterApi(weekStart: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewPublishRoster(weekStart));
  }
  return handleRequest<RosterPublishResponse>(() =>
    clientRequest().post("estate/roster/publish", { weekStart }),
  );
}

/** What one publish changed: "View changes". */
function getRosterPublicationApi({ publicationId }: { publicationId: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewRosterPublication(publicationId));
  }
  return handleRequest<RosterPublication>(() =>
    clientRequest().get(
      `estate/roster/publications/${encodeURIComponent(publicationId)}`,
    ),
  );
}

export {
  getRosterApi,
  getRosterCandidatesApi,
  createShiftApi,
  updateShiftApi,
  unassignShiftApi,
  copyLastWeekRosterApi,
  publishRosterApi,
  getRosterPublicationApi,
};
