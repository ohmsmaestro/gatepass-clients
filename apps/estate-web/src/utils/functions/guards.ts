import { formatTime } from "./format";
import type { BadgeContent } from "./people";
import type {
  Guard,
  GuardRole,
  GuardShiftRow,
  GuardStatus,
} from "@/api/interfaces/guards";

const ROLE_LABELS: Record<GuardRole, string> = {
  GUARD: "Guard",
  SECURITY_LEAD: "Security lead",
};

export function guardRoleLabel(role: GuardRole): string {
  return ROLE_LABELS[role];
}

/** A guard with no usual gate covers all of them (a security lead). */
export const ALL_GATES_LABEL = "All gates";

export function usualGateLabel(usualGate: string | null): string {
  return usualGate ?? ALL_GATES_LABEL;
}

/**
 * The status badge of a guard (estate PRD 6.6): "● On shift" (green) or
 * "Off" (grey) once the PIN is set, "PIN not set" (amber) until then,
 * "PIN reset" (amber) while a reset code is waiting.
 */
export function guardStatusBadge(
  status: GuardStatus,
  isOnShift: boolean,
): BadgeContent {
  if (status === "SETUP_PENDING") {
    return { label: "PIN not set", tone: "warning" };
  }
  if (status === "PIN_RESET") {
    return { label: "PIN reset", tone: "warning" };
  }
  if (status === "REMOVED") {
    return { label: "Removed", tone: "neutral" };
  }
  return isOnShift
    ? { label: "On shift", tone: "success", hasDot: true }
    : { label: "Off", tone: "neutral" };
}

/** "Musa Abubakar" → "Musa A.": how a guard is named on a gate card. */
export function shortGuardName(fullName: string): string {
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] ?? "";
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : "";
  return lastName ? `${firstName} ${lastName.charAt(0)}.` : firstName;
}

/** "7:00 am" → "7 am"; "4:30 pm" stays. */
function shortClock(timestamp: string): string {
  return formatTime(timestamp).replace(":00", "");
}

/** "7 am – 7 pm": the hours of a shift. */
export function shiftHoursLabel(
  shift: Pick<GuardShiftRow, "startsAt" | "endsAt">,
): string {
  return `${shortClock(shift.startsAt)} – ${shortClock(shift.endsAt)}`;
}

/** "Halogen Security · HS-20417", or the guarantor, or a dash. */
export function agencyLabel(
  guard: Pick<Guard, "agencyName" | "agencyRef" | "guarantor">,
): string {
  const agencyParts = [guard.agencyName, guard.agencyRef].filter(Boolean);
  if (agencyParts.length > 0) {
    return agencyParts.join(" · ");
  }
  return guard.guarantor || "—";
}

const CANCELLED_SHIFT_STATES: readonly GuardShiftRow["state"][] = [
  "CANCELLED",
  "DRAFT",
];

/** Shifts the guard is actually due to work: not a draft, not cancelled. */
export function isWorkedShift(shift: GuardShiftRow): boolean {
  return !CANCELLED_SHIFT_STATES.includes(shift.state);
}

const SHIFT_STATE_BADGES: Record<GuardShiftRow["state"], BadgeContent> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PUBLISHED: { label: "Coming up", tone: "info" },
  SIGNED_IN: { label: "On shift", tone: "success", hasDot: true },
  COMPLETED: { label: "Worked", tone: "neutral" },
  MISSED: { label: "Missed", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export function shiftStateBadge(state: GuardShiftRow["state"]): BadgeContent {
  return SHIFT_STATE_BADGES[state];
}
