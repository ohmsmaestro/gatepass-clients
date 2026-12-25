import { startCase } from "lodash";
import type { ConsoleRole } from "@/api/interfaces/auth";

/** Badge tones of the design. Every tone is a tinted pill with darker text. */
export type StatusTone =
  "success" | "warning" | "danger" | "info" | "purple" | "neutral";

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-success-bg text-success-fg",
  warning: "bg-warning-bg text-warning-fg",
  danger: "bg-danger-bg text-danger-fg",
  info: "bg-info-bg text-info-fg",
  purple: "bg-purple-bg text-purple-fg",
  neutral: "bg-neutral-bg text-neutral-fg",
};

const TONE_DOT_CLASSES: Record<StatusTone, string> = {
  success: "bg-success-strong",
  warning: "bg-warning-strong",
  danger: "bg-danger-strong",
  info: "bg-info-fg",
  purple: "bg-purple-fg",
  neutral: "bg-content-muted",
};

/**
 * Backend status literal → tone. Domains add their literals here as their
 * screens are built; an unknown status is neutral.
 */
const STATUS_TONES: Record<string, StatusTone> = {
  ACTIVE: "success",
  PAID: "success",
  CHECKED_IN: "success",
  ALLOWED: "success",
  ONLINE: "success",
  PENDING: "warning",
  INVITED: "warning",
  DUE: "warning",
  CHECK: "warning",
  OVERDUE: "danger",
  DENIED: "danger",
  OPEN: "danger",
  SUSPENDED: "danger",
  PAUSED: "danger",
  OFFLINE: "neutral",
  CLOSED: "neutral",
  ENDED: "neutral",
  DRAFT: "neutral",
  SCHEDULED: "info",
  EVENT: "purple",
  STAFF: "purple",
};

export function statusTone(status: string): StatusTone {
  return STATUS_TONES[status] ?? "neutral";
}

export function statusClasses(status: string): string {
  return TONE_CLASSES[statusTone(status)];
}

export function toneClasses(tone: StatusTone): string {
  return TONE_CLASSES[tone];
}

export function toneDotClasses(tone: StatusTone): string {
  return TONE_DOT_CLASSES[tone];
}

/** "CHECKED_IN" → "Checked in" */
export function statusLabel(status: string): string {
  const words = startCase(status.toLowerCase());
  return words.charAt(0) + words.slice(1).toLowerCase();
}

const ROLE_LABELS: Record<ConsoleRole, string> = {
  ESTATE_MANAGER: "Estate manager",
  SECURITY_LEAD: "Security lead",
  ACCOUNTS: "Accounts",
  FRONT_DESK: "Front desk",
};

export function roleLabel(role: ConsoleRole): string {
  return ROLE_LABELS[role];
}
