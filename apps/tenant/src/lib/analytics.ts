import { type AnalyticsQueueStorage, createAnalytics } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import * as Crypto from "expo-crypto";
import {
  plainDeviceStore,
  useConnectivityStore,
} from "@gatepass/mobile-shell/native";

type PassType = "GUEST" | "DELIVERY" | "STAFF" | "EVENT" | "ARTISAN";
type AmountBand = "UNDER_10K" | "10K_50K" | "50K_250K" | "250K_1M" | "OVER_1M";
type PaymentMethod = "CARD" | "TRANSFER" | "USSD" | "WALLET";

interface PassProperties {
  type?: PassType;
  after_check_in?: boolean;
}

interface PaymentProperties {
  plan?: string;
  includes_service_charge?: boolean;
  method?: PaymentMethod;
  amount_band?: AmountBand;
  bill_count?: number;
  seconds_waiting?: number;
  failure_code?: string;
}

interface PowerProperties {
  amount_band?: AmountBand;
  method?: PaymentMethod;
  seconds_to_token?: number;
  attempts?: number;
  action?: "copy" | "read_aloud" | "share";
}

/**
 * The product events of the tenant app (SYSTEM_DESIGN section 15) with
 * the properties each takes. Names are `snake_case`, past tense.
 * Properties are ids, enums, counts and flags: never a name, a phone
 * number, a gate code, a token, a reference or free text; amounts go in
 * bands.
 */
export interface TenantAnalyticsEvents {
  app_opened: { cold: boolean; locked: boolean; offline: boolean };
  screen_viewed: { route: string };
  sign_in_submitted: { new_device?: boolean };
  sign_in_failed: { error_code: string; tries_left?: number };
  sign_in_succeeded: { new_device?: boolean };
  app_unlocked: { method: "pin" | "password"; offline?: boolean };
  unlock_failed: { method: "pin" | "password"; offline?: boolean };
  password_reset_completed: Record<string, never>;
  invite_code_checked: {
    result: "found" | "not_found" | "expired" | "used";
    source: "link" | "typed";
    invite_type?: string;
  };
  invite_request_shared: { role: string; had_phone: boolean };
  signup_step_completed: {
    step:
      | "phone"
      | "otp"
      | "password"
      | "pin"
      | "notifications"
      | "review"
      | "linked";
    otp_channel?: string;
  };
  push_permission_answered: { granted: boolean; source: "primer" | "later" };
  tenancy_confirmed: Record<string, never>;
  tenancy_change_suggested: Record<string, never>;
  first_run_action: { action: "make_pass" | "skip" };
  home_viewed: { role: string; has_walk_in: boolean; offline: boolean };
  pass_sheet_opened: { source: string };
  pass_created: {
    type: PassType;
    /** Where the sheet was opened from; the hook knows only "offline". */
    source?: "home" | "fab" | "empty" | "first_run" | "offline";
    seconds_to_create?: number;
    party_size?: number;
    used_recent?: boolean;
    used_contact?: boolean;
    offline: boolean;
  };
  pass_shared: { channel: string; type: PassType };
  pass_preview_opened: Record<string, never>;
  pass_extended: PassProperties;
  pass_edited: PassProperties;
  pass_revoked: PassProperties;
  pass_revoke_undone: PassProperties;
  staff_pass_changed: {
    change: "days" | "hours" | "paused" | "resumed" | "alerts" | "ended";
  };
  event_pass_created: {
    mode?: string;
    guest_limit?: number;
    guests_driving?: boolean;
  };
  event_limit_raised: { guest_limit?: number };
  event_ended: Record<string, never>;
  walkin_received: { surface: "lock_screen" | "home_card" | "request_view" };
  walkin_answered: {
    surface: "lock_screen" | "home_card" | "request_view";
    decision: "approved" | "denied";
    seconds_to_answer?: number;
    result: "ok" | "already_decided" | "expired" | "failed";
  };
  visit_log_filtered: { category: string };
  visit_log_exported: { format: string };
  notification_opened: { type: string; surface: "push" | "inbox" };
  notifications_marked_read: Record<string, never>;
  offline_pass_synced: {
    result: string;
    error_code?: string;
    minutes_waiting?: number;
  };
  tenancy_viewed: { tab?: string };
  terms_proposal_answered: { answer: "accepted" | "countered" };
  bills_viewed: { bill_count: number };
  waitlist_joined: Record<string, never>;
  checkout_viewed: PaymentProperties;
  payment_started: PaymentProperties;
  payment_succeeded: PaymentProperties;
  payment_failed: PaymentProperties;
  payment_expired: PaymentProperties;
  payment_cancelled: PaymentProperties;
  transfer_check_tapped: Record<string, never>;
  transfer_detail_copied: { field: "amount" | "account" };
  history_filtered: { kind: string };
  statement_exported: { format: string };
  receipt_viewed: { kind?: string };
  receipt_shared: { action: "share" | "pdf" };
  dispute_submitted: {
    reason: string;
    has_evidence: boolean;
    subject: "payment" | "off_app";
  };
  offapp_payment_answered: {
    answer: "confirmed" | "rejected";
    method?: string;
  };
  power_purchase_started: PowerProperties;
  power_token_delivered: PowerProperties;
  power_refunded: PowerProperties;
  power_token_action: PowerProperties;
  meter_validated: { disco?: string; type?: string; result: string };
  meter_saved: { disco?: string; type?: string };
  profile_saved: { changed_photo: boolean };
  password_changed: { signed_out_others?: boolean };
  pin_changed: Record<string, never>;
  phone_changed: Record<string, never>;
  device_signed_out: Record<string, never>;
  security_pref_changed: { pref: string };
  notification_pref_changed: {
    event_type?: string;
    channel?: string;
    enabled: boolean;
  };
  household_member_invited: { permissions: string; relationship?: string };
  household_member_changed: { change: string };
  consent_changed: { type: string; granted: boolean };
  data_export_requested: Record<string, never>;
  account_deletion_requested: {
    reason?: string;
    had_wallet_balance?: boolean;
  };
  help_question_opened: { question_id: string };
  support_message_sent: { has_attachment: boolean };
  support_call_tapped: Record<string, never>;
  signed_out: {
    source: "sheet" | "lock_screen" | "remote" | "session_expired";
    queued_passes?: number;
  };
  error_shown: { code: string; route: string };
}

/** The band an amount falls in; amounts never travel as numbers. */
export function amountBandOf(amountKobo: number): AmountBand {
  const naira = amountKobo / 100;
  if (naira < 10_000) {
    return "UNDER_10K";
  }
  if (naira < 50_000) {
    return "10K_50K";
  }
  if (naira < 250_000) {
    return "50K_250K";
  }
  return naira < 1_000_000 ? "250K_1M" : "OVER_1M";
}

/** The method of a payment as analytics names it. */
export function analyticsMethodOf(
  method: "BANK_TRANSFER" | "USSD" | "WALLET" | "CARD",
): PaymentMethod {
  return method === "BANK_TRANSFER" ? "TRANSFER" : method;
}

const QUEUE_STORAGE_KEY = "analyticsQueue";

/** The waiting events hold no personal data, so they sit in the plain device store. */
const queueStorage: AnalyticsQueueStorage = {
  read: () => plainDeviceStore().read(QUEUE_STORAGE_KEY),
  write: (serializedQueue) =>
    plainDeviceStore().write(QUEUE_STORAGE_KEY, serializedQueue),
};

/**
 * The tenant app's analytics (TEN-116). No vendor is chosen yet, so the
 * transport discards every batch and nothing leaves the phone; the typed
 * event map, the offline queue and the redaction are in place for it.
 * `EXPO_PUBLIC_ANALYTICS_DISABLED=true` turns tracking off in a build.
 *
 * ```ts
 * analytics.track("pass_created", { type: "GUEST", source: "fab", offline: false });
 * ```
 */
export const analytics = createAnalytics<TenantAnalyticsEvents>({
  isEnabled: process.env.EXPO_PUBLIC_ANALYTICS_DISABLED !== "true",
  queueStorage,
});

let isInitialized = false;

/**
 * Who the events belong to (SYSTEM_DESIGN section 15): the SHA-256 of the
 * user id and the estate of the active home, never a name or a number.
 * The platform's `/auth/me` carries the estate's id, not its three-letter
 * code, so the id stands in for the code (and only for the tenant's own
 * homes; a household membership does not name the estate).
 */
async function identifySignedInUser(): Promise<void> {
  const session = useSessionStore.getState();
  if (session.user === null) {
    return;
  }
  const userId = session.user.id;
  const activeTenancyId = session.activeTenancyId;
  // A household membership carries no estate id: a member has none.
  const activeHome = session.memberships?.tenancies.find(
    (tenancy) => tenancy.tenancyId === activeTenancyId,
  );
  const hashedUserId = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    userId,
  );
  if (useSessionStore.getState().user?.id === userId) {
    analytics.identify({
      hashedUserId,
      estateCode: activeHome?.estateId ?? null,
    });
  }
}

let signOutSource: TenantAnalyticsEvents["signed_out"] | null = null;

/**
 * Says how the coming sign-out was asked for ("Sign out" on the sheet,
 * "Not you? Sign out" on the lock screen), with the passes still waiting
 * to sync. A sign-out nobody announced is the platform's doing.
 */
export function noteSignOutSource(
  source: "sheet" | "lock_screen",
  queuedPasses?: number,
): void {
  signOutSource = { source, queued_passes: queuedPasses };
}

/**
 * Connects analytics to the connection state (queue offline, flush on
 * reconnect), to sign-in (`identify` with the hashed user id and the
 * estate) and to sign-out (queue and identity dropped). Called once by
 * App.tsx.
 */
export function initializeAnalytics(): void {
  if (isInitialized) {
    return;
  }
  isInitialized = true;
  analytics.setOnline(useConnectivityStore.getState().isOnline);
  useConnectivityStore.subscribe((connectivity) => {
    analytics.setOnline(connectivity.isOnline);
  });
  useSessionStore.subscribe((session, previousSession) => {
    if (
      session.status === "signedOut" &&
      previousSession.status !== "signedOut"
    ) {
      analytics.reset();
      // After the reset, so the event is not dropped with the queue.
      analytics.track(
        "signed_out",
        signOutSource ?? {
          source:
            session.signedOutNotice === "sessionExpired"
              ? "session_expired"
              : "remote",
        },
      );
      signOutSource = null;
      return;
    }
    if (
      session.user !== null &&
      (session.user.id !== previousSession.user?.id ||
        session.activeTenancyId !== previousSession.activeTenancyId ||
        session.memberships !== previousSession.memberships)
    ) {
      void identifySignedInUser().catch(() => undefined);
    }
  });
  void identifySignedInUser().catch(() => undefined);
}

let currentRouteName = "";

/** The route on screen, for `error_shown`. */
export function currentAnalyticsRoute(): string {
  return currentRouteName;
}

/** Screen views come from the navigation container, by route name only. */
export function trackScreenView(routeName: string | undefined): void {
  if (routeName !== undefined && routeName !== currentRouteName) {
    currentRouteName = routeName;
    analytics.track("screen_viewed", { route: routeName });
  }
}
