/**
 * Analytics seam (EST-021, estate SYSTEM_DESIGN 14.3). Pages call
 * `track("notifications_opened", { category })`; where the event goes is
 * decided by the adapter, and until a provider is chosen and its keys are
 * set (`VITE_ANALYTICS_HOST`, `VITE_ANALYTICS_KEY`) the adapter does
 * nothing. No vendor SDK is loaded.
 *
 * Properties never carry personal data: no names, phones, emails, plates,
 * pass codes, amounts or free text. The lint rule in
 * `apps/estate-web/eslint.rules.mjs` refuses such property names.
 */

/**
 * Event names of estate SYSTEM_DESIGN 14.3, in the order of its table.
 * `estate_switched` and `web_vital_reported` (EST-021: web vitals per
 * route) are the console's additions.
 */
export type AnalyticsEventName =
  | "page_viewed"
  | "signin_submitted"
  | "signin_second_step_shown"
  | "signin_succeeded"
  | "signin_failed"
  | "password_reset_requested"
  | "password_reset_completed"
  | "estate_request_submitted"
  | "setup_checklist_viewed"
  | "setup_step_started"
  | "setup_skipped"
  | "setup_call_requested"
  | "overview_range_changed"
  | "sos_banner_shown"
  | "sos_banner_responded"
  | "notifications_opened"
  | "notification_opened"
  | "notifications_marked_read"
  | "search_opened"
  | "search_result_opened"
  | "search_no_results"
  | "signout_confirmed"
  | "estate_switched"
  | "gate_activity_filtered"
  | "visit_opened"
  | "watchlist_added"
  | "watchlist_removed"
  | "incident_logged"
  | "incident_note_added"
  | "incident_owner_changed"
  | "incident_closed"
  | "incident_close_undone"
  | "guard_added"
  | "guard_removed"
  | "guard_pin_reset"
  | "phone_enrol_started"
  | "phone_enrol_completed"
  | "phone_revoked"
  | "shift_assigned"
  | "shift_changed"
  | "shift_unassigned"
  | "roster_copied"
  | "roster_published"
  | "unit_added"
  | "unit_import_checked"
  | "unit_import_committed"
  | "landlord_invited"
  | "landlord_invite_resent"
  | "landlord_invite_cancelled"
  | "invite_link_copied"
  | "access_paused"
  | "access_resumed"
  | "levy_billed"
  | "levy_due_date_changed"
  | "announcement_sent"
  | "report_viewed"
  | "scheduled_report_toggled"
  | "export_requested"
  | "export_ready"
  | "export_failed"
  | "settings_saved"
  | "team_member_invited"
  | "team_member_role_changed"
  | "team_member_removed"
  | "help_contact_opened"
  | "help_guide_opened"
  | "error_shown"
  | "realtime_state_changed"
  | "web_vital_reported";

export type AnalyticsPropertyValue =
  string | number | boolean | null | undefined | readonly string[];

export type AnalyticsProperties = Record<string, AnalyticsPropertyValue>;

/** Sent with every event. Hashes, never ids or names. */
export interface AnalyticsCommonProperties {
  estateHash?: string;
  userHash?: string;
  role?: string;
  route: string;
  appVersion: string;
  viewport: string;
}

/** What a provider must implement to receive the console's events. */
export interface AnalyticsAdapter {
  track: (
    eventName: AnalyticsEventName,
    properties: AnalyticsProperties & AnalyticsCommonProperties,
  ) => void;
}

const NO_OP_ADAPTER: AnalyticsAdapter = {
  track: () => undefined,
};

/** Analytics is off unless both keys are set at build time. */
export const IS_ANALYTICS_ENABLED = Boolean(
  import.meta.env.VITE_ANALYTICS_HOST && import.meta.env.VITE_ANALYTICS_KEY,
);

const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? "dev";

let analyticsAdapter: AnalyticsAdapter = NO_OP_ADAPTER;
let sessionProperties: Pick<
  AnalyticsCommonProperties,
  "estateHash" | "userHash" | "role"
> = {};

/** Installs the provider's adapter; ignored while analytics is off. */
export function setAnalyticsAdapter(adapter: AnalyticsAdapter | null): void {
  analyticsAdapter = adapter && IS_ANALYTICS_ENABLED ? adapter : NO_OP_ADAPTER;
}

/** A short one-way hash, so an id is never sent as it is. */
async function hashOf(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest).slice(0, 8))
    .map((digestByte) => digestByte.toString(16).padStart(2, "0"))
    .join("");
}

/** Called by the auth context when the session or the estate changes. */
export async function setAnalyticsSession(
  session: { userId: string; estateId: string; role: string } | null,
): Promise<void> {
  if (!session || !IS_ANALYTICS_ENABLED) {
    sessionProperties = {};
    return;
  }
  try {
    const [userHash, estateHash] = await Promise.all([
      hashOf(session.userId),
      hashOf(session.estateId),
    ]);
    sessionProperties = { userHash, estateHash, role: session.role };
  } catch {
    // No hashing here (not a secure context): events go without the hashes.
    sessionProperties = { role: session.role };
  }
}

/** Record ids in a path are replaced, so a route never names a record. */
const RECORD_ID_PATTERN =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\/[A-Za-z0-9_-]{24,}(?=\/|$)/gi;

export function analyticsRouteOf(pathname: string): string {
  return pathname.replace(RECORD_ID_PATTERN, (matchedText) =>
    matchedText.startsWith("/") ? "/:token" : ":id",
  );
}

/** Records one event. Never throws: analytics must not break a page. */
export function track(
  eventName: AnalyticsEventName,
  properties: AnalyticsProperties = {},
): void {
  if (!IS_ANALYTICS_ENABLED) {
    return;
  }
  try {
    analyticsAdapter.track(eventName, {
      ...properties,
      ...sessionProperties,
      route: analyticsRouteOf(window.location.pathname),
      appVersion: APP_VERSION,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
    });
  } catch {
    // An analytics failure is never the user's problem.
  }
}
