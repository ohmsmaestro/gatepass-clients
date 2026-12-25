import { type GatepassApiClient, AppError } from "@gatepass/api-client";
import type { Schema } from "@gatepass/api-client";
import type { PassListTab } from "../../../data/keys";
import { tenancyHeader } from "../../../data/tenancyHeader";
import type { CreatePassRequest, UpdatePassRequest } from "../model/passForm";
import type { Pass, PassDetail } from "../model/passView";

/**
 * Every pass request the app sends, as plain functions over the typed
 * client. The hooks wrap these with the query cache; nothing else in the
 * feature calls the platform for passes. Each function acts in the active
 * home (`X-Tenancy-Id`) and throws `AppError` when the platform refuses.
 */
export type PassPage = Schema<"TenantPassListResponse">;
export type PassOptions = Schema<"TenantPassOptions">;
export type ShareChannel = Schema<"TenantSharePassRequest">["channel"];
export type OfflinePassItem = Schema<"TenantOfflinePassItem">;
export type OfflinePassResult = Schema<"TenantOfflinePassResult">;

export type EventArrivals = Schema<"TenantEventArrivals">;
/** How a guard's ask is answered: let the guest in now, or refuse. */
export type HostRequestAnswer = "ALLOW_NOW" | "DECLINE";

export const PASSES_PER_PAGE = 25;
const ONE_HOUR_MINUTES = 60;

function requireAnswer<Answer>(answer: Answer | undefined, name: string): Answer {
  if (answer === undefined) {
    throw new Error(`The ${name} answer was empty.`);
  }
  return answer;
}

/** One page of a tab of the list: `GET /tenant/passes?tab=`. */
export async function fetchPassPage(
  apiClient: GatepassApiClient,
  tab: PassListTab,
  cursor?: string,
): Promise<PassPage> {
  const { data: passPage } = await apiClient.GET("/tenant/passes", {
    params: {
      header: tenancyHeader(),
      query: { tab, limit: PASSES_PER_PAGE, cursor },
    },
  });
  return requireAnswer(passPage, "passes");
}

/** One pass with its activity: `GET /tenant/passes/{id}`. */
export async function fetchPass(
  apiClient: GatepassApiClient,
  passId: string,
): Promise<PassDetail> {
  const { data: pass } = await apiClient.GET("/tenant/passes/{id}", {
    params: { header: tenancyHeader(), path: { id: passId } },
  });
  return requireAnswer(pass, "pass");
}

/**
 * Form data of a new pass: limits, gates, recent guests and, for a phone
 * with a registered pass key, the reserved gate codes and what the phone
 * writes into the tokens it signs (`GET /tenant/pass-options`).
 */
export async function fetchPassOptions(
  apiClient: GatepassApiClient,
): Promise<PassOptions> {
  const { data: passOptions } = await apiClient.GET("/tenant/pass-options", {
    params: { header: tenancyHeader() },
  });
  return requireAnswer(passOptions, "pass options");
}

/**
 * `POST /tenant/passes` with the `Idempotency-Key` of one submission: the
 * same key and body answer the same pass again. Throws
 * `PASS_LIMIT_DURATION`, `ACCESS_PAUSED`, `TENANCY_NOT_ACTIVE`,
 * `PASS_STAFF_NOT_ALLOWED`, `VALIDATION_FAILED`.
 */
export async function createPass(
  apiClient: GatepassApiClient,
  request: CreatePassRequest,
  idempotencyKey: string,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST("/tenant/passes", {
    params: {
      header: { ...tenancyHeader(), "Idempotency-Key": idempotencyKey },
    },
    body: request,
  });
  return requireAnswer(pass, "create pass");
}

/**
 * `PATCH /tenant/passes/{id}` with `If-Match`. Throws
 * `CONFLICT_STALE_VERSION` when the pass changed elsewhere,
 * `PASS_NOT_EDITABLE` and `PASS_LIMIT_DURATION`.
 */
export async function updatePass(
  apiClient: GatepassApiClient,
  passId: string,
  version: number,
  changes: UpdatePassRequest,
): Promise<Pass> {
  const { data: pass } = await apiClient.PATCH("/tenant/passes/{id}", {
    params: {
      path: { id: passId },
      header: { ...tenancyHeader(), "If-Match": String(version) },
    },
    body: changes,
  });
  return requireAnswer(pass, "update pass");
}

/**
 * `updatePass`, and when the pass changed elsewhere the fresh version is
 * read and the same changes are sent once more; a second conflict is thrown.
 */
export async function updatePassOnLatestVersion(
  apiClient: GatepassApiClient,
  passId: string,
  version: number,
  changes: UpdatePassRequest,
): Promise<Pass> {
  try {
    return await updatePass(apiClient, passId, version, changes);
  } catch (thrownValue) {
    if (
      !(thrownValue instanceof AppError) ||
      thrownValue.code !== "CONFLICT_STALE_VERSION"
    ) {
      throw thrownValue;
    }
    const currentPass = await fetchPass(apiClient, passId);
    return updatePass(apiClient, passId, currentPass.version, changes);
  }
}

/** "+1 hour": `POST /tenant/passes/{id}/extend`. Throws `PASS_LIMIT_DURATION` at the estate's limit. */
export async function extendPass(
  apiClient: GatepassApiClient,
  passId: string,
  minutes: number = ONE_HOUR_MINUTES,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST("/tenant/passes/{id}/extend", {
    params: { header: tenancyHeader(), path: { id: passId } },
    body: { minutes },
  });
  return requireAnswer(pass, "extend pass");
}

/** "Revoke pass": `POST /tenant/passes/{id}/revoke`. */
export async function revokePass(
  apiClient: GatepassApiClient,
  passId: string,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST("/tenant/passes/{id}/revoke", {
    params: { header: tenancyHeader(), path: { id: passId } },
  });
  return requireAnswer(pass, "revoke pass");
}

/** "Undo": `POST /tenant/passes/{id}/revoke/undo`. Throws `PASS_UNDO_WINDOW_PASSED` after 10 seconds. */
export async function undoRevokePass(
  apiClient: GatepassApiClient,
  passId: string,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST(
    "/tenant/passes/{id}/revoke/undo",
    { params: { header: tenancyHeader(), path: { id: passId } } },
  );
  return requireAnswer(pass, "undo revoke");
}

/** "Pause pass": `POST /tenant/passes/{id}/pause`. The gate denies until resumed. */
export async function pausePass(
  apiClient: GatepassApiClient,
  passId: string,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST("/tenant/passes/{id}/pause", {
    params: { header: tenancyHeader(), path: { id: passId } },
  });
  return requireAnswer(pass, "pause pass");
}

/** `POST /tenant/passes/{id}/resume`. */
export async function resumePass(
  apiClient: GatepassApiClient,
  passId: string,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST("/tenant/passes/{id}/resume", {
    params: { header: tenancyHeader(), path: { id: passId } },
  });
  return requireAnswer(pass, "resume pass");
}

/** "End staff pass" / "End event": `POST /tenant/passes/{id}/end`. */
export async function endPass(
  apiClient: GatepassApiClient,
  passId: string,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST("/tenant/passes/{id}/end", {
    params: { header: tenancyHeader(), path: { id: passId } },
  });
  return requireAnswer(pass, "end pass");
}

/**
 * Answers a guard's "ask host" (`POST /tenant/passes/{id}/extend` with
 * `allowNow` or `decline`): the start moves to now, or the pass is left as
 * it is. "+1 hour" on an ended pass is `extendPass`.
 */
export async function answerHostRequest(
  apiClient: GatepassApiClient,
  passId: string,
  answer: HostRequestAnswer,
): Promise<Pass> {
  const { data: pass } = await apiClient.POST("/tenant/passes/{id}/extend", {
    params: { header: tenancyHeader(), path: { id: passId } },
    body: answer === "ALLOW_NOW" ? { allowNow: true } : { decline: true },
  });
  return requireAnswer(pass, "host request");
}

/**
 * Who has arrived at an event, newest first: `GET
 * /tenant/passes/{id}/arrivals`. `null` when the platform has no arrivals
 * for the pass (404), so the screen shows "No arrivals yet".
 */
export async function fetchEventArrivals(
  apiClient: GatepassApiClient,
  passId: string,
): Promise<EventArrivals | null> {
  try {
    const { data: arrivals } = await apiClient.GET(
      "/tenant/passes/{id}/arrivals",
      { params: { header: tenancyHeader(), path: { id: passId } } },
    );
    return arrivals ?? null;
  } catch (thrownValue) {
    if (thrownValue instanceof AppError && thrownValue.status === 404) {
      return null;
    }
    throw thrownValue;
  }
}

/** Records that a share target was opened: `POST /tenant/passes/{id}/shares`. */
export async function recordPassShare(
  apiClient: GatepassApiClient,
  passId: string,
  channel: ShareChannel,
): Promise<void> {
  await apiClient.POST("/tenant/passes/{id}/shares", {
    params: { header: tenancyHeader(), path: { id: passId } },
    body: { channel },
  });
}

/**
 * Uploads passes made without internet: `POST /tenant/passes/offline-batch`.
 * At most 10 items; each is stored or refused on its own and the answer
 * lists a result per `clientRef`.
 */
export async function uploadOfflinePasses(
  apiClient: GatepassApiClient,
  items: OfflinePassItem[],
): Promise<OfflinePassResult[]> {
  const { data: results } = await apiClient.POST(
    "/tenant/passes/offline-batch",
    { params: { header: tenancyHeader() }, body: items },
  );
  return requireAnswer(results, "offline batch");
}

/** A short-lived read URL of a file, e.g. a gate photo: `GET /tenant/files/{id}`. */
export async function fetchFileUrl(
  apiClient: GatepassApiClient,
  fileId: string,
): Promise<string> {
  const { data: download } = await apiClient.GET("/tenant/files/{id}", {
    params: { header: tenancyHeader(), path: { id: fileId } },
  });
  return requireAnswer(download, "file").url;
}
