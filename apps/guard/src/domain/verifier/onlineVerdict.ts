import type {
  DenyReason,
  PassType,
  Verdict,
  VerdictReason,
  VerdictScreen,
} from "./verifier";

/**
 * The platform's answer to the online double-check, in the phone's own
 * vocabulary (platform SYSTEM_DESIGN section 9; guard SYSTEM_DESIGN section
 * 7.4). `POST /guard/verify` answers with a verdict and a reason; this maps
 * each documented pair to the verdict screen that shows it, whether the
 * platform's verdict is better or worse than the phone's.
 *
 * Deny: `UNKNOWN_CODE`, `REVOKED`, `EXPIRED` (swept), `ENDED`,
 * `ALREADY_USED`, `ACCESS_PAUSED`, `PASS_PAUSED`, `WATCHLIST_STOP`.
 * Check: `NOT_YET_VALID`, `EXPIRED` (past its window), `OUTSIDE_SCHEDULE`,
 * `LIMIT_REACHED`, `WRONG_GATE`, `WATCHLIST_WARN`, `PASS_NOT_SYNCED`.
 */
export interface OnlineVerdict {
  verdict: Verdict;
  reason: VerdictReason;
  denyReason: DenyReason | null;
  screen: VerdictScreen;
  /** The screen cannot be drawn without the pass record. */
  needsPass: boolean;
}

const ALLOW_SCREEN_BY_TYPE: Record<PassType, VerdictScreen> = {
  GUEST: "GuardResult",
  DELIVERY: "GuardDelivery",
  STAFF: "GuardStaffResult",
  EVENT: "GuardEvent",
};

function deny(
  reason: VerdictReason,
  denyReason: DenyReason,
  screen: VerdictScreen,
  needsPass = true,
): OnlineVerdict {
  return { verdict: "DENY", reason, denyReason, screen, needsPass };
}

function check(
  reason: VerdictReason,
  denyReason: DenyReason,
  screen: VerdictScreen,
  needsPass = true,
): OnlineVerdict {
  return { verdict: "CHECK", reason, denyReason, screen, needsPass };
}

/**
 * `null` = the answer says nothing the phone can act on (an unknown reason,
 * or "not synced" which is what the phone already shows): the local verdict
 * stays.
 */
export function mapOnlineVerdict(
  answer: { verdict: string; reason: string | null },
  subject: { entryMethod: "QR" | "CODE"; passType: PassType | null },
): OnlineVerdict | null {
  const isTyped = subject.entryMethod === "CODE";
  switch (answer.verdict) {
    case "ALLOW":
      return subject.passType === null
        ? null
        : {
            verdict: "ALLOW",
            reason: "VALID",
            denyReason: null,
            screen: ALLOW_SCREEN_BY_TYPE[subject.passType],
            needsPass: true,
          };
    case "DENY":
      switch (answer.reason) {
        case "UNKNOWN_CODE":
          return deny("UNKNOWN_CODE", "UNKNOWN_CODE", "GuardInvalid", false);
        case "REVOKED":
          // 82 for a typed code, 77 for a scanned pass, as offline.
          return deny(
            "REVOKED",
            "REVOKED",
            isTyped ? "GuardInvalid" : "GuardDeny",
          );
        case "EXPIRED":
          // Swept and tombstoned: there is nothing left to extend.
          return deny("EXPIRED", "EXPIRED", "GuardDeny");
        case "ENDED":
          return deny("ENDED", "OTHER", "GuardDeny");
        case "ALREADY_USED":
          return deny("ALREADY_USED", "ALREADY_USED", "GuardDeny");
        case "ACCESS_PAUSED":
          return deny("ACCESS_PAUSED", "ACCESS_PAUSED", "GuardDeny");
        case "PASS_PAUSED":
          return deny("PASS_PAUSED", "PASS_PAUSED", "GuardDeny");
        case "WATCHLIST_STOP":
          return deny("WATCHLIST_STOP", "WATCHLIST_STOP", "GuardInvalid");
        default:
          return null;
      }
    case "CHECK":
      switch (answer.reason) {
        case "NOT_YET_VALID":
          return check("NOT_YET_VALID", "NOT_YET_VALID", "GuardCheck");
        case "EXPIRED":
          return check("EXPIRED", "EXPIRED", "GuardExpired");
        case "OUTSIDE_SCHEDULE":
          return check("OUTSIDE_SCHEDULE", "OUTSIDE_SCHEDULE", "GuardExpired");
        case "LIMIT_REACHED":
          return check("LIMIT_REACHED", "LIMIT_REACHED", "GuardCheck");
        case "WRONG_GATE":
          return check("OTHER_GATE", "OTHER", "GuardCheck");
        case "WATCHLIST_WARN":
          // An entry added since the last sync: the warning the phone
          // would have shown itself.
          return check("WATCHLIST_WARN", "OTHER", "GuardCheck");
        default:
          // `PASS_NOT_SYNCED` and anything newer than this build.
          return null;
      }
    default:
      return null;
  }
}

const VERDICT_RANK: Record<Verdict, number> = { ALLOW: 0, CHECK: 1, DENY: 2 };

/** How the platform's verdict compares with the phone's. */
export function verdictChange(
  localVerdict: Verdict,
  onlineVerdict: Verdict,
): "upgrade" | "downgrade" | "same" {
  const difference = VERDICT_RANK[onlineVerdict] - VERDICT_RANK[localVerdict];
  return difference === 0 ? "same" : difference < 0 ? "upgrade" : "downgrade";
}
