import type { ApiError } from "@/api/client/request";

/** `409 CONFLICT_STALE_VERSION`: the `If-Match` version is no longer current. */
export function isStaleVersionError(error: ApiError): boolean {
  return error.code === "CONFLICT_STALE_VERSION";
}

/** `403 ACCESS_DENIED`: the server always wins over the client's idea of the role. */
export function isAccessDeniedError(error: ApiError): boolean {
  return error.code === "ACCESS_DENIED" || error.status === 403;
}

/** Shown after the form has been reloaded with the other person's values. */
export const STALE_VERSION_MESSAGE =
  "Someone else changed this. Review and save again.";

/** Shown in place of a region the signed-in role may not read. */
export const NO_PERMISSION_MESSAGE =
  "Your role doesn’t allow this. Ask an estate manager if you need it.";
