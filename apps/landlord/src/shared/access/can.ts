import { useSessionStore } from "@gatepass/mobile-shell";
import { type ReactNode, useMemo } from "react";
import { useActiveLandlordProfileStore } from "../bootstrap/activeLandlordProfile";
import { environment } from "../bootstrap/env";
import {
  type CaretakerPermission,
  type LandlordContext,
  resolveLandlordContext,
} from "../bootstrap/landlordContext";

/**
 * Everything the interface gates between landlord and caretaker
 * (SYSTEM_DESIGN section 8). The landlord has every action.
 */
export const LANDLORD_ACTIONS = [
  "portfolio.view",
  "money.view",
  "offapp.record",
  "tenant.invite",
  "tenant.invite.editTerms",
  "property.manage",
  "tenancy.manage",
  "reminders.manage",
  "dispute.respond",
  "payout.manage",
  "team.manage",
] as const;

export type LandlordAction = (typeof LANDLORD_ACTIONS)[number];

/**
 * What a caretaker needs for an action: one permission, `ANY` active
 * membership, or nothing listed when only the landlord may do it.
 */
const CARETAKER_REQUIREMENTS: Partial<
  Record<LandlordAction, CaretakerPermission | "ANY">
> = {
  "portfolio.view": "ANY",
  "money.view": "SEE_LEDGER",
  "offapp.record": "RECORD_CASH",
  "tenant.invite": "INVITE_TENANTS",
};

/**
 * Role gating between landlord and caretaker, decided from the active
 * context. This is for the interface only: it avoids offering what the
 * platform would refuse; the platform enforces every permission.
 */
export function can(
  landlordContext: LandlordContext | null,
  action: LandlordAction,
): boolean {
  if (landlordContext === null) {
    return false;
  }
  if (landlordContext.role === "LANDLORD") {
    return true;
  }
  const requirement = CARETAKER_REQUIREMENTS[action];
  if (requirement === undefined) {
    return false;
  }
  return (
    requirement === "ANY" || landlordContext.permissions.includes(requirement)
  );
}

/** The active landlord or caretaker context, from the session. */
export function useLandlordContext(): LandlordContext | null {
  const memberships = useSessionStore((session) => session.memberships);
  const selectedProfileId = useActiveLandlordProfileStore(
    (activeProfile) => activeProfile.selectedProfileId,
  );
  return useMemo(
    () => resolveLandlordContext(memberships, selectedProfileId),
    [memberships, selectedProfileId],
  );
}

/**
 * Whether the signed-in role may do something. Without a session (design
 * preview only) everything is shown.
 */
export function useCan(action: LandlordAction): boolean {
  const landlordContext = useLandlordContext();
  if (landlordContext === null) {
    return environment.designPreview;
  }
  return can(landlordContext, action);
}

interface CanProps {
  action: LandlordAction;
  children: ReactNode;
  /** Shown instead when the role lacks the action; nothing by default. */
  fallback?: ReactNode;
}

/** Renders its children only for a role that may do `action`: gated elements are removed, not disabled. */
export function Can({ action, children, fallback = null }: CanProps) {
  return useCan(action) ? children : fallback;
}
