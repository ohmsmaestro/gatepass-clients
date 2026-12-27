import {
  type AnalyticsQueueStorage,
  createAnalytics,
  createCrashReporter,
} from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  plainDeviceStore,
  useConnectivityStore,
} from "@gatepass/mobile-shell/native";
import Constants from "expo-constants";
import { useEffect, useRef } from "react";
import { environment } from "../bootstrap/env";
import { resolveLandlordContext } from "../bootstrap/landlordContext";
import { createCrashTransport } from "./crashTransport";

type NoProperties = Record<string, never>;

/**
 * The product events of the landlord app (PRD section "Analytics") with
 * the properties each takes. Properties are ids, enums, counts and flags:
 * never a name, a phone number, an account number, an amount in naira, a
 * reference or free text.
 */
export interface LandlordAnalyticsEvents {
  lnd_screen_viewed: { route: string };
  // Sign in
  lnd_sign_in_submitted: NoProperties;
  lnd_sign_in_failed: { code: string };
  lnd_sign_in_succeeded: NoProperties;
  lnd_account_type_switched: NoProperties;
  lnd_new_device_code_verified: NoProperties;
  lnd_password_reset_started: NoProperties;
  lnd_password_reset_completed: NoProperties;
  // Registration
  lnd_invite_opened: { status: string };
  lnd_invite_accept_tapped: NoProperties;
  lnd_signup_details_completed: { ownership_type: string; has_email: boolean };
  lnd_signup_phone_verified: { channel: string };
  lnd_signup_password_created: NoProperties;
  lnd_pin_created: NoProperties;
  lnd_kyc_submitted: { method: string };
  lnd_kyc_result: { result: string; attempt: number };
  lnd_kyc_success_next: { choice: string };
  // Payout
  lnd_payout_resolve_result: { match: boolean };
  lnd_payout_saved: { schedule: string; use_for_all: boolean };
  lnd_payout_change_started: NoProperties;
  lnd_payout_change_pin_result: { ok: boolean };
  lnd_payout_changed: NoProperties;
  // Portfolio
  lnd_dashboard_viewed: { state: string };
  lnd_dashboard_filter_changed: { filter: string };
  lnd_needs_you_tapped: { type: string };
  lnd_needs_you_unknown_kind: { type: string };
  lnd_quick_action_tapped: { action: string };
  lnd_property_added: {
    units: number;
    type: string;
    managed_for_owner: boolean;
  };
  lnd_proof_uploaded: { content_type: string };
  lnd_unit_saved: {
    frequency: string;
    instalments: number;
    has_meter: boolean;
  };
  lnd_property_search: { has_results: boolean };
  // Tenants
  lnd_tenant_invite_sent: {
    plan: string;
    has_agreement: boolean;
    share_rules: boolean;
    already_paid: boolean;
    by_role: string;
  };
  lnd_tenant_invite_resent: NoProperties;
  lnd_tenant_invite_cancelled: NoProperties;
  lnd_terms_proposed: { pct_change_bucket: string };
  lnd_terms_counter_answered: { answer: string };
  lnd_tenancy_end_submitted: {
    reason: string;
    deductions_count: number;
    stop_access: boolean;
    mark_vacant: boolean;
  };
  lnd_tenancy_end_withdrawn: NoProperties;
  lnd_manual_reminder_sent: NoProperties;
  // Money
  lnd_reminders_saved: {
    offsets: string;
    late: boolean;
    summary: boolean;
    channels: string;
    tone: string;
  };
  lnd_ledger_viewed: NoProperties;
  lnd_ledger_filter_changed: { filter: string };
  lnd_receipt_viewed: NoProperties;
  lnd_receipt_shared: { kind: string };
  lnd_offapp_recorded: { method: string; has_proof: boolean; by_role: string };
  lnd_dispute_viewed: { days_left: number };
  lnd_dispute_responded: { response: string; has_evidence: boolean };
  lnd_settlements_viewed: NoProperties;
  lnd_statement_exported: { kind: string; format: string };
  // Team and settings
  lnd_notification_opened: { type: string };
  lnd_caretaker_invited: { permissions: string; properties: number };
  lnd_caretaker_updated: NoProperties;
  lnd_caretaker_removed: NoProperties;
  lnd_profile_saved: { changed: string };
  lnd_notif_pref_changed: { row: string; on: boolean };
  lnd_password_changed: NoProperties;
  lnd_help_search: { has_results: boolean };
  lnd_help_contact_tapped: { channel: string };
  lnd_sign_out_confirmed: NoProperties;
  lnd_sign_out_cancelled: NoProperties;
  // Quality
  lnd_api_error: { code: string; route: string };
  lnd_offline_banner_shown: NoProperties;
  lnd_push_opened: { type: string };
  lnd_gated_action_blocked: { action: string };
}

const QUEUE_STORAGE_KEY = "analyticsQueue";

/** The waiting events hold no personal data, so they sit in the plain device store. */
const queueStorage: AnalyticsQueueStorage = {
  read: () => plainDeviceStore().read(QUEUE_STORAGE_KEY),
  write: (serializedQueue) =>
    plainDeviceStore().write(QUEUE_STORAGE_KEY, serializedQueue),
};

/**
 * The landlord app's analytics (LND-116). No vendor is chosen yet, so the
 * transport discards every batch and nothing leaves the phone; the typed
 * event map, the offline queue and the redaction are in place for it.
 * `EXPO_PUBLIC_ANALYTICS_DISABLED=true` turns tracking off in a build.
 *
 * ```ts
 * analytics.track("lnd_ledger_filter_changed", { filter: "OWING" });
 * ```
 */
export const analytics = createAnalytics<LandlordAnalyticsEvents>({
  isEnabled: process.env.EXPO_PUBLIC_ANALYTICS_DISABLED !== "true",
  queueStorage,
});

/**
 * Crash and handled-problem reports (LND-116): redacted, with the release
 * and the `traceId` and `code` of an API error. They are posted to the
 * endpoint of `CRASH_REPORT_URL` (crashTransport.ts); a build without one
 * drops them, so nothing leaves the phone.
 */
export const crashReporter = createCrashReporter(
  createCrashTransport({
    endpointUrl: environment.crashReportUrl,
    publicKey: environment.crashReportKey,
    environmentName: environment.appEnvironment,
    allowsInsecureEndpoint: environment.appVariant === "development",
  }),
);
crashReporter.setContext({ release: Constants.expoConfig?.version });

/**
 * Who acts in the app, for the `by_role` property: "LANDLORD" or
 * "CARETAKER" ("UNKNOWN" without a landlord context).
 */
export function currentLandlordRole(): string {
  return (
    resolveLandlordContext(useSessionStore.getState().memberships)?.role ??
    "UNKNOWN"
  );
}

/** React Native's hook for errors nothing caught (`ErrorUtils`). */
interface UncaughtErrorHooks {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (
    handler: (error: unknown, isFatal?: boolean) => void,
  ) => void;
}

/**
 * An error nothing caught is reported before React Native's own handler
 * runs (the red box in development, the crash in a release build).
 */
function reportUncaughtErrors(): void {
  const errorHooks = (globalThis as { ErrorUtils?: UncaughtErrorHooks })
    .ErrorUtils;
  if (errorHooks === undefined) {
    return;
  }
  const previousHandler = errorHooks.getGlobalHandler();
  errorHooks.setGlobalHandler((error, isFatal) => {
    try {
      crashReporter.report(error, {
        errorCode: isFatal ? "UNCAUGHT_FATAL" : "UNCAUGHT",
      });
    } catch {
      // Reporting never stands in the way of the handler below.
    }
    previousHandler(error, isFatal);
  });
}

let isInitialized = false;

/**
 * Connects analytics to the connection state (queue offline, flush on
 * reconnect) and to sign-out (queue and identity dropped). Called once
 * by LandlordApp.tsx.
 */
export function initializeAnalytics(): void {
  if (isInitialized) {
    return;
  }
  isInitialized = true;
  reportUncaughtErrors();
  analytics.setOnline(useConnectivityStore.getState().isOnline);
  useConnectivityStore.subscribe((connectivity, previousConnectivity) => {
    analytics.setOnline(connectivity.isOnline);
    // The offline notices appear when the connection goes; the event
    // waits in the queue and leaves with the next connection.
    if (!connectivity.isOnline && previousConnectivity.isOnline) {
      analytics.track("lnd_offline_banner_shown");
    }
  });
  useSessionStore.subscribe((session, previousSession) => {
    if (
      session.status === "signedOut" &&
      previousSession.status !== "signedOut"
    ) {
      analytics.reset();
    }
  });
}

/**
 * Tracks once per mounted screen, as soon as `isReady` is true: the
 * "viewed" events, which wait for the data they describe.
 *
 * ```ts
 * useTrackWhen(dispute !== undefined, () =>
 *   analytics.track("lnd_dispute_viewed", { days_left: dispute.daysLeft }),
 * );
 * ```
 */
export function useTrackWhen(isReady: boolean, trackEvent: () => void): void {
  const hasTracked = useRef(false);
  useEffect(() => {
    if (isReady && !hasTracked.current) {
      hasTracked.current = true;
      trackEvent();
    }
  });
}

/** Screen views come from the navigation container, by route name only. */
export function trackScreenView(routeName: string | undefined): void {
  if (routeName !== undefined) {
    analytics.track("lnd_screen_viewed", { route: routeName });
    crashReporter.setContext({ routeName });
  }
}
