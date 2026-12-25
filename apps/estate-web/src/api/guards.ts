import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import {
  previewCreateEnrolmentCode,
  previewCreateGuard,
  previewEnrolmentStatus,
  previewGuardDetail,
  previewGuardList,
  previewGuardSetupCode,
  previewRemoveGuard,
  previewResetGuardPin,
  previewRevokeGateDevice,
  previewUpdateGuard,
} from "./gate-preview";
import type { PreviewResult } from "./people-preview";
import type {
  EnrolmentCode,
  EnrolmentCodeStatus,
  Guard,
  GuardCreateRequest,
  GuardCreateResponse,
  GuardDetail,
  GuardDetailTab,
  GuardListQuery,
  GuardListResponse,
  GuardPinResetResponse,
  GuardSetupCodeResponse,
  GuardUpdateRequest,
} from "@/api/interfaces/guards";

/** Rows a page of the guards table holds; the platform's default. */
export const GUARDS_PAGE_SIZE = 25;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/** The estate's guards by tab, with the tab counts. Guards roles (`x-roles`). */
function getGuardsApi(guardListQuery: GuardListQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewGuardList(guardListQuery));
  }
  return handleRequest<GuardListResponse>(() =>
    clientRequest().get("estate/guards", {
      params: {
        tab: guardListQuery.tab,
        gateId: guardListQuery.gateId || undefined,
        q: guardListQuery.search.trim() || undefined,
        page: guardListQuery.page,
        size: GUARDS_PAGE_SIZE,
      },
    }),
  );
}

/**
 * One guard with the week's figures. The tab chooses what comes with it:
 * `OVERVIEW` today's latest entries and the week's shifts, `GATE_LOG` the
 * entries, `SHIFTS` the shifts, `INCIDENTS` the incidents the guard raised.
 */
function getGuardApi({
  guardId,
  tab,
}: {
  guardId: string;
  tab: GuardDetailTab;
}) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewGuardDetail(guardId, tab));
  }
  return handleRequest<GuardDetail>(() =>
    clientRequest().get(`estate/guards/${encodeURIComponent(guardId)}`, {
      params: { tab },
    }),
  );
}

/**
 * Adds a guard. The platform texts a one-time setup code to the guard and
 * returns it once, so the manager can read it out. `GUARD_PHONE_IN_USE`
 * when another guard of the estate has the number.
 */
function createGuardApi(guardRequest: GuardCreateRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateGuard(guardRequest));
  }
  return handleRequest<GuardCreateResponse>(() =>
    clientRequest().post("estate/guards", guardRequest),
  );
}

export interface GuardUpdate extends GuardUpdateRequest {
  guardId: string;
  /** The `version` the drawer was opened with, sent as `If-Match`. */
  version: number;
}

function updateGuardApi({ guardId, version, ...guardChanges }: GuardUpdate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewUpdateGuard(guardId, guardChanges));
  }
  return handleRequest<Guard>(() =>
    clientRequest({ headers: { "If-Match": String(version) } }).patch(
      `estate/guards/${encodeURIComponent(guardId)}`,
      guardChanges,
    ),
  );
}

export interface GuardRemoval {
  guardId: string;
  /**
   * "Remove anyway" was ticked for a guard who is on shift. Assumption:
   * the contract names `GUARD_ON_SHIFT` but not the confirmation flag, so
   * it is sent as `?force=true` until the contract says otherwise.
   */
  isForced: boolean;
}

/** Removes a guard: they can no longer sign in on any gate phone. */
function removeGuardApi({ guardId, isForced }: GuardRemoval) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewRemoveGuard(guardId, isForced));
  }
  return handleRequest<Guard>(() =>
    clientRequest().delete(`estate/guards/${encodeURIComponent(guardId)}`, {
      params: isForced ? { force: true } : undefined,
    }),
  );
}

/**
 * Resets a guard's PIN: the guard is signed out of the gate phone at once
 * and creates a new PIN with the returned one-time code, which is also
 * texted to them.
 */
function resetGuardPinApi(guardId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewResetGuardPin(guardId));
  }
  return handleRequest<GuardPinResetResponse>(() =>
    clientRequest().post(
      `estate/guards/${encodeURIComponent(guardId)}/pin-reset`,
    ),
  );
}

/** A fresh setup code for a guard who has not created a PIN yet. */
function createGuardSetupCodeApi(guardId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewGuardSetupCode(guardId));
  }
  return handleRequest<GuardSetupCodeResponse>(() =>
    clientRequest().post(
      `estate/guards/${encodeURIComponent(guardId)}/setup-code`,
    ),
  );
}

/**
 * A one-time code that enrols a phone for a gate: single use, 15 minutes.
 * Issuing another for the same gate stops the one before it.
 */
function createEnrolmentCodeApi(gateId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateEnrolmentCode(gateId));
  }
  return handleRequest<EnrolmentCode>(() =>
    clientRequest().post(
      `estate/gates/${encodeURIComponent(gateId)}/enrolment-codes`,
    ),
  );
}

/** Whether the phone has typed the code yet: waiting, enrolled or expired. */
function getEnrolmentCodeApi({
  gateId,
  codeId,
}: {
  gateId: string;
  codeId: string;
}) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewEnrolmentStatus(codeId));
  }
  return handleRequest<EnrolmentCodeStatus>(() =>
    clientRequest().get(
      `estate/gates/${encodeURIComponent(gateId)}/enrolment-codes/${encodeURIComponent(codeId)}`,
    ),
  );
}

/** Revokes a lost or stolen gate phone: it stops working at once. */
function revokeGateDeviceApi(deviceId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewRevokeGateDevice(deviceId));
  }
  return handleRequest<null>(() =>
    clientRequest().delete(
      `estate/gate-devices/${encodeURIComponent(deviceId)}`,
    ),
  );
}

export {
  getGuardsApi,
  getGuardApi,
  createGuardApi,
  updateGuardApi,
  removeGuardApi,
  resetGuardPinApi,
  createGuardSetupCodeApi,
  createEnrolmentCodeApi,
  getEnrolmentCodeApi,
  revokeGateDeviceApi,
};
