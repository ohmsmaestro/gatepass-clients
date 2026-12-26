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

/** What a status badge shows: its words, its tone and whether it has a dot. */
export interface StatusBadgeContent {
  label: string;
  tone: StatusTone;
  hasDot?: boolean;
}

/**
 * Every platform enum the console draws as a status, by domain: its label
 * and badge tone as estate SYSTEM_DESIGN section 6.1 lists them (EST-020).
 * The design's green, amber, red, grey and purple are `success`,
 * `warning`, `danger`, `neutral` and `purple`; its navy and blue are both
 * `info`. The per-domain helpers (`gateStatusBadge`, `incidentStatusBadge`,
 * `landlordStatusBadge` …) read their words and tones from here and add
 * only what depends on the record: a time ("Left 12:49"), an amount the
 * estate is owed ("Owes ₦75,000") or a number of days ("Overdue 20 days").
 * Rent is a status only; no entry here carries a rent amount.
 */
export const STATUS_BADGES = {
  /** Gate log rows (`statusKind`). `LEFT` gets its time from the row. */
  visit: {
    INSIDE: { label: "Inside", tone: "success" },
    LEFT: { label: "Left", tone: "neutral" },
    OVERSTAYED: { label: "Overstayed", tone: "warning" },
    TURNED_AWAY: { label: "Turned away", tone: "danger" },
    INCIDENT: { label: "Incident", tone: "warning" },
    EVENT_LIVE: { label: "Event live", tone: "purple" },
  },
  /** `OPEN_EMERGENCY` is `OPEN` on an incident of category `EMERGENCY`. */
  incident: {
    OPEN: { label: "Open", tone: "warning", hasDot: true },
    OPEN_EMERGENCY: { label: "Open", tone: "danger", hasDot: true },
    WATCHING: { label: "Watching", tone: "info", hasDot: true },
    CLOSED: { label: "Closed", tone: "success" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
  },
  incidentCategory: {
    EMERGENCY: { label: "Emergency", tone: "danger" },
    GATE: { label: "Gate", tone: "warning" },
    VISIT: { label: "Visit", tone: "neutral" },
    ESTATE: { label: "Estate", tone: "info" },
  },
  watchlistAction: {
    STOP: { label: "All gates", tone: "danger" },
    WARN: { label: "Warn only", tone: "warning" },
  },
  /** `ON_SHIFT` and `OFF` are an `ACTIVE` guard on and off a shift. */
  guard: {
    ON_SHIFT: { label: "On shift", tone: "success", hasDot: true },
    OFF: { label: "Off", tone: "neutral" },
    SETUP_PENDING: { label: "PIN not set", tone: "warning" },
    PIN_RESET: { label: "PIN reset", tone: "warning" },
    REMOVED: { label: "Removed", tone: "neutral" },
  },
  /** A guard's shifts on the guard page. */
  shift: {
    DRAFT: { label: "Draft", tone: "neutral" },
    PUBLISHED: { label: "Coming up", tone: "info" },
    SIGNED_IN: { label: "On shift", tone: "success", hasDot: true },
    COMPLETED: { label: "Worked", tone: "neutral" },
    MISSED: { label: "Missed", tone: "danger" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
  },
  occupancy: {
    OCCUPIED: { label: "Occupied", tone: "success" },
    VACANT: { label: "Vacant", tone: "neutral" },
  },
  /** `OWES` is followed by what the estate is owed: "Owes ₦75,000". */
  serviceCharge: {
    PAID: { label: "Paid", tone: "success" },
    OWES: { label: "Owes", tone: "warning" },
    OWNER_BILLED: { label: "Owner billed", tone: "neutral" },
    PART_PAID: { label: "Part paid", tone: "warning" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
  },
  /** Status only: the estate never receives a rent amount. */
  rent: {
    UP_TO_DATE: { label: "Up to date", tone: "success" },
    OVERDUE: { label: "Overdue", tone: "danger" },
  },
  /** `INVITED` reads "Invited 2 days ago" with the invite's age. */
  landlord: {
    ACTIVE: { label: "Active", tone: "success", hasDot: true },
    JOINED: { label: "Joined", tone: "info", hasDot: true },
    INVITED: { label: "Invited", tone: "info" },
    INVITE_EXPIRED: { label: "Invite expired", tone: "danger" },
    CLOSED: { label: "Closed", tone: "neutral" },
  },
  /** A landlord's identity check (`kyc_status`). */
  identity: {
    VERIFIED: { label: "Verified", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    FAILED: { label: "Not verified", tone: "danger" },
  },
  resident: {
    ACTIVE: { label: "Active", tone: "success", hasDot: true },
    PAUSED: { label: "Access paused", tone: "danger", hasDot: true },
    ENDED: { label: "Tenancy ended", tone: "neutral" },
    INVITE_WAITING: { label: "Invite waiting", tone: "info" },
  },
  householdMember: {
    ACTIVE: { label: "Active", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    REMOVED: { label: "Removed", tone: "neutral" },
  },
  staffPresence: {
    INSIDE: { label: "Inside", tone: "success", hasDot: true },
    OUT: { label: "Out", tone: "neutral" },
  },
  levy: {
    COLLECTING: { label: "Collecting", tone: "warning", hasDot: true },
    COMPLETE: { label: "Complete", tone: "success" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
  },
  levyLine: {
    OWES: { label: "Owes", tone: "warning" },
    PAID: { label: "Paid", tone: "success" },
  },
  /** Money on its way to the estate account. */
  settlement: {
    PENDING: { label: "Scheduled", tone: "info" },
    ON_HOLD: { label: "On hold", tone: "warning" },
    PROCESSING: { label: "On its way", tone: "info", hasDot: true },
    PAID_OUT: { label: "Paid", tone: "success" },
    FAILED: { label: "Failed", tone: "danger" },
    REVERSED: { label: "Reversed", tone: "danger" },
  },
  /** Console team: the "Security" column. */
  teamMember: {
    INVITED: { label: "Invited", tone: "info" },
    ACTIVE: { label: "2-step on", tone: "success" },
  },
} as const satisfies Record<string, Record<string, StatusBadgeContent>>;

export type StatusDomain = keyof typeof STATUS_BADGES;

/** The label, tone and dot of one status of one domain. */
export function statusBadge<Domain extends StatusDomain>(
  domain: Domain,
  status: keyof (typeof STATUS_BADGES)[Domain],
): StatusBadgeContent {
  return STATUS_BADGES[domain][status] as StatusBadgeContent;
}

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
