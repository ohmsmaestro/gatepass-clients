import type { AppError } from "@gatepass/api-client";

/** The word that arms "Delete my account"; compared exactly. */
export const DELETE_CONFIRMATION_WORD = "DELETE";

/** The contract requires a reason; the design makes it optional. */
export const UNSTATED_DELETION_REASON = "OTHER";

export interface DeletionBlocker {
  code: string;
  message: string;
}

/**
 * The reasons a deletion is blocked, from `DELETION_BLOCKED`
 * `details: [{ blockers: [{ code, message }] }]`. When the platform sent
 * none, its own sentence is the one blocker.
 */
export function deletionBlockersOf(error: AppError): DeletionBlocker[] {
  const blockers = error.detail("blockers");
  const listedBlockers = Array.isArray(blockers)
    ? blockers.flatMap((blocker): DeletionBlocker[] => {
        if (typeof blocker === "string") {
          return [{ code: blocker, message: blocker }];
        }
        if (typeof blocker !== "object" || blocker === null) {
          return [];
        }
        const { code, message } = blocker as {
          code?: unknown;
          message?: unknown;
        };
        return typeof message === "string" && message.length > 0
          ? [{ code: typeof code === "string" ? code : message, message }]
          : [];
      })
    : [];
  if (listedBlockers.length > 0) {
    return listedBlockers;
  }
  return error.message.length > 0
    ? [{ code: error.code, message: error.message }]
    : [];
}
