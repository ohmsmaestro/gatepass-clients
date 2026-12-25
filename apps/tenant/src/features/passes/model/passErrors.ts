import type { AppError } from "@gatepass/api-client";
import { copy } from "../../../copy/en";
import { generalErrorMessage } from "../../../lib/errors";
import { formatLimit } from "./passWindow";

interface HomeNames {
  unitLabel: string;
  estateName: string;
}

/**
 * The words for a refused pass request, from the error code and the
 * details the platform documents for it (`limitHours`, `guestsPerEvent`,
 * `status`). The platform's own sentence is the fallback.
 */
export function passErrorMessage(error: AppError, home: HomeNames): string {
  switch (error.code) {
    case "ACCESS_PAUSED":
      return home.unitLabel && home.estateName
        ? copy.passes.newPass.accessPaused(home.estateName, home.unitLabel)
        : copy.passes.newPass.accessPausedNoHome;
    case "TENANCY_NOT_ACTIVE":
      return copy.passes.newPass.tenancyEnded;
    case "PASS_STAFF_NOT_ALLOWED":
      return home.estateName
        ? copy.passes.newPass.staffNotAllowed(home.estateName)
        : error.message;
    case "CONFLICT_STALE_VERSION":
      return copy.passes.newPass.changedElsewhere;
    case "PASS_UNDO_WINDOW_PASSED":
      return copy.passes.detail.undoTooLate;
    case "PASS_LIMIT_DURATION": {
      // `details: [{ limitHours }]`: the longest pass the estate allows.
      const limitHours = error.numberDetail("limitHours");
      return limitHours !== undefined && limitHours > 0 && home.estateName
        ? copy.passes.whenSheet.tooLong(home.estateName, formatLimit(limitHours))
        : generalErrorMessage(error);
    }
    case "PASS_EVENT_LIMIT_EXCEEDED": {
      // `details: [{ guestsPerEvent }]`: the most guests the estate allows.
      const guestsPerEvent = error.numberDetail("guestsPerEvent");
      return guestsPerEvent !== undefined && home.estateName
        ? copy.passes.newPass.eventLimit(home.estateName, guestsPerEvent)
        : generalErrorMessage(error);
    }
    case "PASS_NOT_EDITABLE": {
      // `details: [{ status, type }]`: the stored status says why.
      const status = error.textDetail("status");
      const notEditableCopy = copy.passes.newPass.notEditable;
      return status !== undefined && status in notEditableCopy
        ? notEditableCopy[status as keyof typeof notEditableCopy]
        : error.message || copy.passes.newPass.notEditableFallback;
    }
    default:
      return generalErrorMessage(error);
  }
}
