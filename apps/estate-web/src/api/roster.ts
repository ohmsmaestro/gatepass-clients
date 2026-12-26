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
  previewRosterMonth,
  previewRosterCandidates,
  previewRosterPublication,
  previewReplaceShiftTemplates,
  previewShiftTemplates,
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
  RosterMonthQuery,
  RosterQuery,
  Shift,
  ShiftCreateRequest,
  ShiftTemplate,
  ShiftTemplatesQuery,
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

/**
 * The same roster for a whole month (`?month=YYYY-MM`): a slot per gate,
 * shift pattern and day. Read only, for the month calendar.
 */
function getRosterMonthApi({ month }: RosterMonthQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewRosterMonth(month));
  }
  return handleRequest<Roster>(() =>
    clientRequest().get("estate/roster", { params: { month } }),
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
 * Moves a planned shift to another guard or other hours: one `PATCH`
 * with the slot's `version` as `If-Match`. `CONFLICT_STALE_VERSION` when
 * someone else changed the shift since the grid was read.
 */
function updateShiftApi({ shiftId, version, ...shiftChanges }: ShiftUpdate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewUpdateShift({ shiftId, version, ...shiftChanges }),
    );
  }
  return handleRequest<Shift>(() =>
    clientRequest({ headers: { "If-Match": String(version) } }).patch(
      `estate/shifts/${encodeURIComponent(shiftId)}`,
      shiftChanges,
    ),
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
 * as drafts; it never overwrites a slot that has a guard. `skipped[]`
 * names each assignment that was not copied, with its reason.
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

/**
 * The shift patterns of every gate. `shiftTemplatesQuery` is not sent:
 * the gate editor asks only while it is open.
 */
function getShiftTemplatesApi(shiftTemplatesQuery: ShiftTemplatesQuery) {
  void shiftTemplatesQuery;
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewShiftTemplates());
  }
  return handleRequest<ShiftTemplate[]>(() =>
    clientRequest().get("estate/shift-templates"),
  );
}

/**
 * Replaces the whole list of shift patterns: send every pattern of every
 * gate, the ones that did not change included. A pattern without an `id`
 * is created; one left out is removed.
 */
function replaceShiftTemplatesApi(shiftTemplates: ShiftTemplate[]) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewReplaceShiftTemplates(shiftTemplates));
  }
  return handleRequest<ShiftTemplate[]>(() =>
    clientRequest().put("estate/shift-templates", shiftTemplates),
  );
}

export {
  getShiftTemplatesApi,
  replaceShiftTemplatesApi,
  getRosterApi,
  getRosterMonthApi,
  getRosterCandidatesApi,
  createShiftApi,
  updateShiftApi,
  unassignShiftApi,
  copyLastWeekRosterApi,
  publishRosterApi,
  getRosterPublicationApi,
};
