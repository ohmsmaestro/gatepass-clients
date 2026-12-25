import clientRequest from "./client";
import { type RequestResult, handleRequest } from "./client/request";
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
  ShiftUpdate,
} from "@/api/interfaces/roster";

/**
 * A change that could not be made and could not be undone either: the
 * slot is empty now (see `updateShiftApi`). Never sent by the platform.
 */
export const SHIFT_LEFT_UNASSIGNED_CODE = "SHIFT_LEFT_UNASSIGNED";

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
 * The `version` of each shift this session has written. The roster's
 * slots do not carry one, and `PATCH /estate/shifts/{id}` refuses
 * `If-Match: *`, so the answers of the console's own writes are the only
 * place a version can be learnt from.
 */
const knownShiftVersions = new Map<string, number>();

function rememberShiftVersion(
  result: RequestResult<Shift>,
): RequestResult<Shift> {
  const [shift] = result;
  if (shift) {
    knownShiftVersions.set(shift.id, shift.version);
  }
  return result;
}

/**
 * Fills a slot. `notifyNow` publishes this one shift and texts the guard;
 * otherwise it is a draft. `ROSTER_CONSECUTIVE_HOURS`, `ROSTER_OVERLAP`
 * and `GATE_CLOSED` refuse it; over-hours comes back as a warning.
 */
async function createShiftApi(
  shiftRequest: ShiftCreateRequest,
): Promise<RequestResult<Shift>> {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateShift(shiftRequest));
  }
  return rememberShiftVersion(
    await handleRequest<Shift>(() =>
      clientRequest().post("estate/shifts", shiftRequest),
    ),
  );
}

/**
 * Moves a planned shift to another guard or other hours.
 *
 * With the shift's `version` (on the slot, or learnt from an earlier
 * write) it is one `PATCH` with `If-Match`. Without it the platform
 * cannot be asked to change the shift, so the change is made with the two
 * calls that need no version: the shift is unassigned and the slot is
 * assigned again. When the new assignment is refused the guard who had
 * the shift is put back, so a refusal never leaves the gate uncovered.
 */
async function updateShiftApi({
  shiftId,
  version,
  previousShift,
  ...shiftChanges
}: ShiftUpdate): Promise<RequestResult<Shift>> {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewUpdateShift({ shiftId, version, ...shiftChanges }),
    );
  }
  const shiftVersion = version ?? knownShiftVersions.get(shiftId) ?? null;
  if (shiftVersion !== null) {
    const patchResult = rememberShiftVersion(
      await handleRequest<Shift>(() =>
        clientRequest({ headers: { "If-Match": String(shiftVersion) } }).patch(
          `estate/shifts/${encodeURIComponent(shiftId)}`,
          shiftChanges,
        ),
      ),
    );
    if (patchResult[1]) {
      // Whatever the refusal, the remembered version may be the reason.
      knownShiftVersions.delete(shiftId);
    }
    return patchResult;
  }

  const [, unassignError] = await unassignShiftApi(shiftId);
  if (unassignError) {
    return [null, unassignError];
  }
  const [changedShift, assignError] = await createShiftApi({
    gateId: previousShift.gateId,
    guardId: shiftChanges.guardId ?? previousShift.guardId,
    startsAt: shiftChanges.startsAt ?? previousShift.startsAt,
    endsAt: shiftChanges.endsAt ?? previousShift.endsAt,
    repeat: "NONE",
    notifyNow: shiftChanges.notifyNow ?? false,
  });
  if (changedShift) {
    return [changedShift, null];
  }
  const [restoredShift] = await createShiftApi({
    gateId: previousShift.gateId,
    guardId: previousShift.guardId,
    startsAt: previousShift.startsAt,
    endsAt: previousShift.endsAt,
    repeat: "NONE",
    notifyNow: false,
  });
  return [
    null,
    restoredShift
      ? assignError
      : {
          ...assignError,
          code: SHIFT_LEFT_UNASSIGNED_CODE,
          message:
            "We couldn’t change this shift, and it now has no guard. Assign it again.",
        },
  ];
}

/** Takes the guard off a shift: the slot is empty again, as a draft. */
function unassignShiftApi(shiftId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewUnassignShift(shiftId));
  }
  knownShiftVersions.delete(shiftId);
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
  getRosterMonthApi,
  getRosterCandidatesApi,
  createShiftApi,
  updateShiftApi,
  unassignShiftApi,
  copyLastWeekRosterApi,
  publishRosterApi,
  getRosterPublicationApi,
};
