import { formatTime } from "@gatepass/core";
import type { CallParameters } from "../../../app/navigation/routes";
import { copy } from "../../../i18n/en";
import type { GateVerification } from "../../../services/gate/gateService";
import { visitorNameOf } from "./verdictText";

/** "Pass ended 6:00 pm", "Pass cancelled 1:05 pm" or "Pass needs checking". */
function callReasonOf(verification: GateVerification): string {
  const { result } = verification;
  const pass = result.pass;
  switch (result.reason) {
    case "REVOKED":
      return result.tombstone === null
        ? copy.calling.reasonCheck
        : copy.calling.reasonCancelled(
            formatTime(result.tombstone.atMilliseconds),
          );
    case "EXPIRED":
    case "ENDED":
      return pass === null
        ? copy.calling.reasonCheck
        : copy.calling.reasonEnded(
            formatTime(
              Math.min(
                pass.validUntilMilliseconds,
                result.tombstone?.atMilliseconds ?? pass.validUntilMilliseconds,
              ),
            ),
          );
    case "WATCHLIST_STOP":
    case "WATCHLIST_WARN":
      return copy.watchlist.title;
    default:
      return copy.calling.reasonCheck;
  }
}

/**
 * What 85 needs to call the host of the pass a verdict is about. `null`
 * when the verdict has no pass (an unknown code): there is nobody to call,
 * and the visitor is handled as one without a pass.
 */
export function hostCallOf(
  verification: GateVerification,
  options: { isDenialLogged?: boolean } = {},
): CallParameters | null {
  const pass = verification.result.pass;
  if (pass === null) {
    return null;
  }
  return {
    target: "PRIMARY",
    calleeName: pass.hostName,
    unitId: pass.unitId,
    unitLabel: pass.unitLabel,
    verification,
    visitorName: visitorNameOf(pass),
    reasonText: callReasonOf(verification),
    ...(options.isDenialLogged ? { isDenialLogged: true } : {}),
  };
}
