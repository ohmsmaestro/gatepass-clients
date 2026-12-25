import type { LandlordAction } from "../shared/access/can";
import type { LandlordRouteName } from "./types";

export type { LandlordAction };

/**
 * Route → required action (SYSTEM_DESIGN section 8). A route that is absent
 * is open to every signed-in role. A caretaker who reaches a gated route,
 * also by link or push, sees the access notice instead of the screen. The
 * backend still enforces every permission.
 */
export const routeRequiredActions: Partial<
  Record<LandlordRouteName, LandlordAction>
> = {
  Properties: "portfolio.view",
  PropertyDetail: "portfolio.view",
  UnitDetail: "portfolio.view",
  TenantInvites: "portfolio.view",
  AddProperty: "property.manage",
  PropertyAdded: "property.manage",
  AddUnit: "property.manage",
  UnitAdded: "property.manage",
  InviteTenant: "tenant.invite",
  TenantInvited: "tenant.invite",
  ProposeTerms: "tenancy.manage",
  TermsSent: "tenancy.manage",
  EndTenancy: "tenancy.manage",
  TenancyEnding: "tenancy.manage",
  Reminders: "reminders.manage",
  RemindersSaved: "reminders.manage",
  Receipt: "money.view",
  RecordPayment: "offapp.record",
  Dispute: "dispute.respond",
  DisputeResolved: "dispute.respond",
  PayoutAccount: "payout.manage",
  PayoutChanged: "payout.manage",
  Settlements: "payout.manage",
  Caretakers: "team.manage",
  CaretakerInvited: "team.manage",
};
