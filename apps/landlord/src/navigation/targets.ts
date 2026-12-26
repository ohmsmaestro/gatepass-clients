import { can, type LandlordAction } from "../shared/access/can";
import type { LandlordContext } from "../shared/bootstrap/landlordContext";
import { routeRequiredActions } from "./guards";
import { navigationRef } from "./navigationRef";
import type { LandlordRouteName, LandlordRouteParamList } from "./types";

/**
 * Where a push, an inbox item or a `gatepass://landlord/…` link leads
 * (SYSTEM_DESIGN section 9). One table serves all three.
 */
export type LandlordTarget =
  | { route: "Receipt"; reference: string }
  | { route: "Settlements" }
  | { route: "PayoutAccount" }
  | { route: "Dispute"; disputeId: string }
  | { route: "Ledger" }
  | { route: "UnitDetail"; unitId: string }
  | { route: "TenantInvites"; filter?: "EXPIRED" }
  | { route: "Reminders" }
  | { route: "SupportChat" }
  | { route: "YourData" }
  | { route: "Notifications" };

/** The fields a notification's `data` can carry; all optional and untrusted. */
export type NotificationData = Readonly<Record<string, unknown>>;

function textField(data: NotificationData, ...fieldNames: string[]): string {
  for (const fieldName of fieldNames) {
    const fieldValue = data[fieldName];
    if (typeof fieldValue === "string" && fieldValue.length > 0) {
      return fieldValue;
    }
  }
  return "";
}

const INBOX: LandlordTarget = { route: "Notifications" };

/**
 * The target of a notification by its `data.type`. A type that is unknown,
 * or whose id is missing, opens the inbox (gap G-19).
 */
export function targetFromNotification(
  notificationType: string,
  data: NotificationData = {},
): LandlordTarget {
  switch (notificationType) {
    // A payment taken back or refunded: its receipt shows what happened.
    case "PAYMENT_REVERSED_LANDLORD":
    case "PAYMENT_REFUNDED_LANDLORD":
    case "PAYMENT_RECEIVED": {
      const reference = textField(data, "reference", "id");
      return reference ? { route: "Receipt", reference } : { route: "Ledger" };
    }
    case "PAYOUT_SENT":
    case "PAYOUT_FAILED":
    case "PAYOUT_REVERSED":
      return { route: "Settlements" };
    case "PAYOUT_ACCOUNT_CHANGED":
      return { route: "PayoutAccount" };
    case "DISPUTE_OPENED":
    case "DISPUTE_RESOLVED":
    case "DISPUTE_ESCALATED": {
      const disputeId = textField(data, "disputeId", "id");
      return disputeId ? { route: "Dispute", disputeId } : INBOX;
    }
    case "OFFAPP_PAYMENT_CONFIRMED":
      return { route: "Ledger" };
    case "INVITE_EXPIRED":
      return { route: "TenantInvites", filter: "EXPIRED" };
    case "INVITE_ACCEPTED":
    case "TERMS_ACCEPTED":
    case "TERMS_COUNTERED":
    case "TERMS_PROPOSED":
    case "TERMS_REPLY_REMINDER":
    case "TENANCY_ENDING":
    case "RENT_LATE_SUMMARY": {
      const unitId = textField(data, "unitId", "id");
      return unitId ? { route: "UnitDetail", unitId } : INBOX;
    }
    case "REMINDER_COPY":
    case "REMINDER_WEEKLY_SUMMARY":
      return { route: "Reminders" };
    case "SUPPORT_REPLY":
      return { route: "SupportChat" };
    // Carries `data.exportId` and no route: the copy is opened from "Your
    // data" (platform SYSTEM_DESIGN section 11).
    case "DATA_EXPORT_READY":
      return { route: "YourData" };
    default:
      return INBOX;
  }
}

const LANDLORD_LINK_PREFIXES = ["gatepass://landlord/", "gatepass-landlord://"];

/**
 * The target of a `gatepass://landlord/…` link, or `null` for any other
 * link (invite links are handled by `linking.ts`; `gatepass.ng/r/…` is the
 * public receipt page and is not this app's).
 */
export function targetFromLink(link: string | null): LandlordTarget | null {
  if (link === null) {
    return null;
  }
  const linkPrefix = LANDLORD_LINK_PREFIXES.find((prefix) =>
    link.startsWith(prefix),
  );
  if (linkPrefix === undefined) {
    return null;
  }
  const [path = ""] = link.slice(linkPrefix.length).split(/[?#]/);
  const [section = "", identifier = ""] = path
    .split("/")
    .filter((pathPart) => pathPart.length > 0)
    .map((pathPart) => decodeURIComponent(pathPart));
  switch (section) {
    case "receipts":
      return identifier ? { route: "Receipt", reference: identifier } : null;
    case "disputes":
      return identifier ? { route: "Dispute", disputeId: identifier } : null;
    case "units":
      return identifier ? { route: "UnitDetail", unitId: identifier } : null;
    case "invites":
      return { route: "TenantInvites" };
    case "ledger":
      return { route: "Ledger" };
    case "settlements":
      return { route: "Settlements" };
    case "reminders":
      return { route: "Reminders" };
    case "payout":
      return { route: "PayoutAccount" };
    case "notifications":
      return INBOX;
    default:
      return null;
  }
}

/** The action a target's route needs, if any (`guards.ts`). */
export function requiredActionOf(
  target: LandlordTarget,
): LandlordAction | undefined {
  return routeRequiredActions[target.route as LandlordRouteName];
}

/** Whether the active role may open a target (SYSTEM_DESIGN section 8). */
export function canOpenTarget(
  landlordContext: LandlordContext | null,
  target: LandlordTarget,
): boolean {
  const requiredAction = requiredActionOf(target);
  return requiredAction === undefined || can(landlordContext, requiredAction);
}

function tabScreen(
  tabStackName: "UnitsStack" | "LedgerStack" | "AccountStack",
  screenName?: string,
  screenParameters?: object,
) {
  return {
    screen: tabStackName,
    params: screenName
      ? { screen: screenName, params: screenParameters, initial: false }
      : undefined,
  };
}

/**
 * Opens a target from outside any screen (a push tap, a link). Tab screens
 * are opened with their tab root underneath and flow screens above the
 * tabs, so back always leads somewhere sensible ("tab root → target").
 * Returns `false` while the main app is not mounted.
 */
export function openLandlordTarget(target: LandlordTarget): boolean {
  if (!navigationRef.isReady()) {
    return false;
  }
  const navigate = navigationRef.navigate as (
    routeName: keyof LandlordRouteParamList,
    routeParameters?: object,
  ) => void;
  switch (target.route) {
    case "Receipt":
      navigate("Receipt", { reference: target.reference });
      return true;
    case "Dispute":
      navigate("Dispute", { disputeId: target.disputeId });
      return true;
    case "TenantInvites":
      navigate(
        "TenantInvites",
        target.filter ? { filter: target.filter } : undefined,
      );
      return true;
    case "Settlements":
    case "Reminders":
    case "SupportChat":
    case "YourData":
    case "Notifications":
      navigate(target.route);
      return true;
    case "Ledger":
      navigate("MainTabs", tabScreen("LedgerStack"));
      return true;
    case "PayoutAccount":
      navigate("MainTabs", tabScreen("AccountStack", "PayoutAccount"));
      return true;
    case "UnitDetail":
      navigate(
        "MainTabs",
        tabScreen("UnitsStack", "UnitDetail", { unitId: target.unitId }),
      );
      return true;
  }
}
