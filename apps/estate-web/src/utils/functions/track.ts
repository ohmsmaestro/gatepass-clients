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

/** Event names of estate SYSTEM_DESIGN 14.3 the console fires or has reserved. */
export type AnalyticsEventName =
  | "page_viewed"
  | "signin_submitted"
  | "signin_second_step_shown"
  | "signin_succeeded"
  | "signin_failed"
  | "signout_confirmed"
  | "estate_switched"
  | "notifications_opened"
  | "notification_opened"
  | "notifications_marked_read"
  | "search_opened"
  | "search_result_opened"
  | "search_no_results"
  | "export_requested"
  | "export_ready"
  | "export_failed"
  | "error_shown"
  | "realtime_state_changed";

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
