import type { QueryClient } from "@tanstack/react-query";
import {
  afterAccountChanged,
  afterDevicesChanged,
  afterGateAccessChanged,
  afterGateActivity,
  afterNotificationsChanged,
  afterTenancyTermsChanged,
} from "../../../data/invalidate";
import { queryKeys } from "../../../data/keys";
import { PUSH_CHANNELS, type PushChannelId } from "./pushChannels";

/**
 * Every push type the app handles (tenant SYSTEM_DESIGN 9.2): the channel
 * it arrives on, the link a tap opens and what it makes stale. One table,
 * so a new type is one row.
 */
export const PUSH_TYPES = [
  "WALKIN_REQUEST",
  "WALKIN_CALL",
  "WALKIN_HOUSEHOLD",
  "PASS_HOST_REQUEST",
  "PASS_ALLOW_EARLY",
  "PASS_EXTEND_REQUEST",
  "VISITOR_ARRIVED",
  "VISITOR_LEFT",
  "STAFF_CHECKIN",
  "OVERSTAY",
  "WALKIN_RECAP",
  "WALKIN_EXPIRED",
  "PAYMENT_RECEIVED",
  "LEVY_PAID",
  "PAYMENT_FAILED",
  "PAYMENT_MISMATCH",
  "PAYMENT_REVERSED",
  "PAYMENT_REFUNDED",
  "RENT_REMINDER",
  "RENT_LATE_REMINDER",
  "LEVY_BILLED",
  "LEVY_REMINDER",
  "POWER_TOKEN",
  "POWER_REFUNDED",
  "LOW_POWER",
  "OFFAPP_PAYMENT_RECORDED",
  "TERMS_PROPOSED",
  "TERMS_COUNTERED",
  "TERMS_ACCEPTED",
  "TERMS_REPLY_REMINDER",
  "PAYOUT_ACCOUNT_CHANGED",
  "TENANCY_END_NOTICE",
  "DISPUTE_RESOLVED",
  "DISPUTE_ESCALATED",
  "ANNOUNCEMENT",
  "ACCESS_PAUSED",
  "ACCESS_RESUMED",
  "NEW_DEVICE_SIGNIN",
  "PHONE_CHANGED",
  "SUPPORT_REPLY",
  "DATA_EXPORT_READY",
] as const;

export type PushType = (typeof PUSH_TYPES)[number];

/** What a push carries in `data`, as text (FCM sends every value as text). */
export interface PushData {
  /** One of `PUSH_TYPES`, or a type this version does not know. */
  type: string;
  /** The id of what the push is about: request, pass, intent, purchase … */
  id?: string;
  deepLink?: string;
  /** The home the push is about (multi-home users). */
  tenancyId?: string;
  /** The remaining values, e.g. the walk-in request's fields. */
  values: Readonly<Record<string, string>>;
}

/** Where everything unknown opens: 29 · Notifications. */
export const NOTIFICATIONS_LINK = "gatepass://notifications";

/**
 * What a cache effect needs to know. Money pushes only route for now: the
 * keys of payments, bills and power arrive with those screens.
 */
type CacheEffect =
  | "walkInRequested"
  | "gateActivity"
  | "passAsked"
  | "accessChanged"
  | "tenancyChanged"
  | "announcement"
  | "securityChanged"
  | "supportReplied"
  | "dataExportReady"
  | "homeOnly"
  | "none";

interface PushTypeRule {
  channel: PushChannelId;
  /** The link when the push does not carry `deepLink`. */
  link: (id: string | undefined) => string;
  effect: CacheEffect;
}

function withId(path: string, fallback: string) {
  return (id: string | undefined) =>
    id ? `gatepass://${path}/${id}` : fallback;
}

const always = (link: string) => () => link;

/** A walk-in request and its two reminders (the call, the household's turn). */
const WALK_IN_REQUEST_RULE: PushTypeRule = {
  channel: PUSH_CHANNELS.gateRequests,
  link: withId("walk-in", "gatepass://home"),
  effect: "walkInRequested",
};

/**
 * The guard asks the host about a pass. SYSTEM_DESIGN 8.3 names the push
 * `PASS_HOST_REQUEST`; the platform sends, and the inbox lists, the
 * catalogue codes `PASS_ALLOW_EARLY` and `PASS_EXTEND_REQUEST`.
 */
const HOST_REQUEST_RULE: PushTypeRule = {
  channel: PUSH_CHANNELS.gateRequests,
  link: (id) => (id ? `gatepass://passes/${id}?ask=1` : "gatepass://passes"),
  effect: "passAsked",
};

const PUSH_TYPE_RULES: Record<PushType, PushTypeRule> = {
  WALKIN_REQUEST: WALK_IN_REQUEST_RULE,
  WALKIN_CALL: WALK_IN_REQUEST_RULE,
  WALKIN_HOUSEHOLD: WALK_IN_REQUEST_RULE,
  PASS_HOST_REQUEST: HOST_REQUEST_RULE,
  PASS_ALLOW_EARLY: HOST_REQUEST_RULE,
  PASS_EXTEND_REQUEST: HOST_REQUEST_RULE,
  VISITOR_ARRIVED: {
    channel: PUSH_CHANNELS.gateActivity,
    link: withId("passes", "gatepass://passes"),
    effect: "gateActivity",
  },
  VISITOR_LEFT: {
    channel: PUSH_CHANNELS.gateActivity,
    link: withId("passes", "gatepass://passes"),
    effect: "gateActivity",
  },
  STAFF_CHECKIN: {
    channel: PUSH_CHANNELS.gateActivity,
    link: withId("passes", "gatepass://passes"),
    effect: "gateActivity",
  },
  OVERSTAY: {
    channel: PUSH_CHANNELS.gateActivity,
    link: withId("passes", "gatepass://passes"),
    effect: "gateActivity",
  },
  WALKIN_RECAP: {
    channel: PUSH_CHANNELS.gateActivity,
    link: always("gatepass://visits"),
    effect: "gateActivity",
  },
  WALKIN_EXPIRED: {
    channel: PUSH_CHANNELS.gateActivity,
    link: always("gatepass://visits"),
    effect: "gateActivity",
  },
  PAYMENT_RECEIVED: {
    channel: PUSH_CHANNELS.money,
    link: withId("receipts", "gatepass://payments"),
    effect: "homeOnly",
  },
  LEVY_PAID: {
    channel: PUSH_CHANNELS.money,
    link: withId("receipts", "gatepass://payments"),
    effect: "homeOnly",
  },
  PAYMENT_FAILED: {
    channel: PUSH_CHANNELS.money,
    link: withId("payments", "gatepass://payments"),
    effect: "none",
  },
  // Money that arrived in the wrong amount: 38 or 39 by the intent.
  PAYMENT_MISMATCH: {
    channel: PUSH_CHANNELS.money,
    link: withId("payments", "gatepass://payments"),
    effect: "homeOnly",
  },
  // A payment taken back or refunded: its receipt, now marked so.
  PAYMENT_REVERSED: {
    channel: PUSH_CHANNELS.money,
    link: withId("receipts", "gatepass://payments"),
    effect: "homeOnly",
  },
  PAYMENT_REFUNDED: {
    channel: PUSH_CHANNELS.money,
    link: withId("receipts", "gatepass://payments"),
    effect: "homeOnly",
  },
  RENT_REMINDER: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://pay/rent"),
    effect: "none",
  },
  RENT_LATE_REMINDER: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://pay/rent"),
    effect: "none",
  },
  LEVY_BILLED: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://bills"),
    effect: "homeOnly",
  },
  LEVY_REMINDER: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://bills"),
    effect: "homeOnly",
  },
  POWER_TOKEN: {
    channel: PUSH_CHANNELS.money,
    link: withId("power/purchases", "gatepass://power"),
    effect: "homeOnly",
  },
  POWER_REFUNDED: {
    channel: PUSH_CHANNELS.money,
    link: withId("power/purchases", "gatepass://power"),
    effect: "homeOnly",
  },
  LOW_POWER: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://power"),
    effect: "none",
  },
  OFFAPP_PAYMENT_RECORDED: {
    channel: PUSH_CHANNELS.money,
    link: withId("off-app-payments", NOTIFICATIONS_LINK),
    effect: "none",
  },
  TERMS_PROPOSED: {
    channel: PUSH_CHANNELS.money,
    link: withId("tenancy/proposals", "gatepass://tenancy"),
    effect: "tenancyChanged",
  },
  TERMS_COUNTERED: {
    channel: PUSH_CHANNELS.money,
    link: withId("tenancy/proposals", "gatepass://tenancy"),
    effect: "tenancyChanged",
  },
  TERMS_ACCEPTED: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://tenancy"),
    effect: "tenancyChanged",
  },
  // An open proposal still waits for the tenant's answer (PLT-248).
  TERMS_REPLY_REMINDER: {
    channel: PUSH_CHANNELS.money,
    link: withId("tenancy/proposals", "gatepass://tenancy"),
    effect: "tenancyChanged",
  },
  PAYOUT_ACCOUNT_CHANGED: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://tenancy"),
    effect: "tenancyChanged",
  },
  TENANCY_END_NOTICE: {
    channel: PUSH_CHANNELS.money,
    link: always("gatepass://tenancy"),
    effect: "tenancyChanged",
  },
  DISPUTE_RESOLVED: {
    channel: PUSH_CHANNELS.money,
    link: withId("disputes", NOTIFICATIONS_LINK),
    effect: "none",
  },
  DISPUTE_ESCALATED: {
    channel: PUSH_CHANNELS.money,
    link: withId("disputes", NOTIFICATIONS_LINK),
    effect: "none",
  },
  ANNOUNCEMENT: {
    channel: PUSH_CHANNELS.estate,
    link: always(NOTIFICATIONS_LINK),
    effect: "announcement",
  },
  ACCESS_PAUSED: {
    channel: PUSH_CHANNELS.gateActivity,
    link: always("gatepass://home"),
    effect: "accessChanged",
  },
  ACCESS_RESUMED: {
    channel: PUSH_CHANNELS.gateActivity,
    link: always("gatepass://home"),
    effect: "accessChanged",
  },
  NEW_DEVICE_SIGNIN: {
    channel: PUSH_CHANNELS.security,
    link: always("gatepass://settings/security"),
    effect: "securityChanged",
  },
  PHONE_CHANGED: {
    channel: PUSH_CHANNELS.security,
    link: always("gatepass://settings/security"),
    effect: "securityChanged",
  },
  SUPPORT_REPLY: {
    channel: PUSH_CHANNELS.support,
    link: always("gatepass://support"),
    effect: "supportReplied",
  },
  // Carries `data.exportId` and no route (platform SYSTEM_DESIGN 11): the
  // app opens Privacy & data → export, which reads the export itself.
  DATA_EXPORT_READY: {
    channel: PUSH_CHANNELS.security,
    link: always("gatepass://privacy/export"),
    effect: "dataExportReady",
  },
};

function isPushType(type: string): type is PushType {
  return type in PUSH_TYPE_RULES;
}

/**
 * The names `data` may give the id of what a push or an inbox card is
 * about, in the order they are tried. The platform does not send
 * `data.id`: it names the entity (`requestId`, `passId`, …).
 */
const TARGET_ID_NAMES = [
  "id",
  "requestId",
  "walkInRequestId",
  "passId",
  "proposalId",
  "offAppPaymentId",
  "purchaseId",
  "intentId",
  "reference",
  "disputeId",
] as const;

/**
 * Types whose `data` names more than one of those, and whose screen takes
 * a particular one: a receipt opens by its reference (the data also
 * carries `intentId`), a case by its id (the data also carries its
 * `GP-CASE-…` reference).
 */
const TYPE_TARGET_ID_NAMES: Readonly<Record<string, readonly string[]>> = {
  PAYMENT_RECEIVED: ["reference"],
  LEVY_PAID: ["reference"],
  PAYMENT_REVERSED: ["reference"],
  PAYMENT_REFUNDED: ["reference"],
  DISPUTE_RESOLVED: ["disputeId"],
  DISPUTE_ESCALATED: ["disputeId"],
};

/** Reads the `data` of a notification; `null` when it carries no type. */
export function readPushData(rawData: unknown): PushData | null {
  if (typeof rawData !== "object" || rawData === null) {
    return null;
  }
  const values: Record<string, string> = {};
  for (const [name, value] of Object.entries(rawData)) {
    if (typeof value === "string") {
      values[name] = value;
    } else if (typeof value === "number" || typeof value === "boolean") {
      values[name] = String(value);
    }
  }
  const type = values.type;
  if (type === undefined || type.length === 0) {
    return null;
  }
  return {
    type,
    id: [...(TYPE_TARGET_ID_NAMES[type] ?? []), ...TARGET_ID_NAMES]
      .map((name) => values[name])
      .find((value) => value !== undefined && value !== ""),
    deepLink: values.deepLink,
    tenancyId: values.tenancyId,
    values,
  };
}

/**
 * The link a push opens: its own `deepLink`, else the one its type
 * implies; a type this version does not know opens Notifications.
 */
export function pushLink(pushData: PushData): string {
  if (pushData.deepLink) {
    return pushData.deepLink;
  }
  return isPushType(pushData.type)
    ? PUSH_TYPE_RULES[pushData.type].link(pushData.id)
    : NOTIFICATIONS_LINK;
}

/** The Android channel of a push type; unknown types use gate activity. */
export function pushChannel(type: string): PushChannelId {
  return isPushType(type)
    ? PUSH_TYPE_RULES[type].channel
    : PUSH_CHANNELS.gateActivity;
}

/**
 * Marks stale what a push changed, in the home it is about. A push is a
 * hint: the screens read the platform again, nothing is written from the
 * payload. Every push also refreshes the notification centre and the bell.
 */
export function applyPushCacheEffect(
  queryClient: QueryClient,
  activeTenancyId: string | null,
  pushData: PushData,
): void {
  const tenancyId = pushData.tenancyId ?? activeTenancyId;
  if (tenancyId === null) {
    return;
  }
  void afterNotificationsChanged(queryClient, tenancyId);
  const effect = isPushType(pushData.type)
    ? PUSH_TYPE_RULES[pushData.type].effect
    : "none";
  switch (effect) {
    case "walkInRequested":
      if (pushData.id) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.walkInRequest(tenancyId, pushData.id),
        });
      }
      return;
    case "gateActivity":
      void afterGateActivity(queryClient, tenancyId);
      return;
    case "passAsked":
      if (pushData.id) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.pass(tenancyId, pushData.id),
        });
      }
      return;
    case "accessChanged":
      void afterGateAccessChanged(queryClient, tenancyId);
      return;
    case "tenancyChanged":
      void afterTenancyTermsChanged(queryClient, tenancyId);
      if (pushData.id) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.proposal(tenancyId, pushData.id),
        });
      }
      return;
    case "securityChanged":
      void afterDevicesChanged(queryClient);
      void afterAccountChanged(queryClient);
      return;
    case "supportReplied":
      void queryClient.invalidateQueries({
        queryKey: queryKeys.supportConversation(tenancyId),
      });
      return;
    case "dataExportReady":
      void queryClient.invalidateQueries({
        queryKey: queryKeys.privacyExport(tenancyId),
      });
      return;
    case "announcement":
    case "homeOnly":
    case "none":
      // Home and the notification centre were marked stale above.
      return;
  }
}
