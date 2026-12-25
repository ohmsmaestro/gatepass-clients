import {
  type SessionMemberships,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { type ReactNode, useMemo } from "react";
import { environment } from "../app/env";

/** What the platform lets a household member do (`AuthMembershipHousehold.permissions`). */
export type HouseholdPermission =
  | "PASSES"
  | "GATE_REQUESTS"
  | "BUY_POWER"
  | "VIEW_ONLY";

/** The signed-in user's place in the active home. */
export interface TenantContext {
  tenancyId: string;
  /** `OWNER` = the primary tenant; `MEMBER` = a household member. */
  role: "OWNER" | "MEMBER";
  /** Empty for the owner, who may do everything. */
  permissions: readonly HouseholdPermission[];
  unitLabel: string;
  estateName: string;
}

/**
 * Everything the interface gates between the owner and household members
 * (PRD section 13). The owner has every action.
 */
export const TENANT_ACTIONS = [
  "home.view",
  "money.view",
  "passes.manage",
  "walkIn.answer",
  "power.buy",
  "tenancy.manage",
  "payments.make",
] as const;

export type TenantAction = (typeof TENANT_ACTIONS)[number];

/**
 * What a household member needs for an action: one permission, `ANY`
 * active membership, or nothing listed when only the owner may do it.
 */
const MEMBER_REQUIREMENTS: Partial<
  Record<TenantAction, HouseholdPermission | "ANY">
> = {
  "home.view": "ANY",
  "passes.manage": "PASSES",
  "walkIn.answer": "GATE_REQUESTS",
  "power.buy": "BUY_POWER",
};

/** The context of the active home, or `null` when the user has left it. */
export function resolveTenantContext(
  memberships: SessionMemberships | null,
  activeTenancyId: string | null,
): TenantContext | null {
  if (memberships === null || activeTenancyId === null) {
    return null;
  }
  const rentedHome = memberships.tenancies.find(
    (tenancy) =>
      tenancy.tenancyId === activeTenancyId && tenancy.status !== "INVITED",
  );
  if (rentedHome) {
    return {
      tenancyId: rentedHome.tenancyId,
      role: "OWNER",
      permissions: [],
      unitLabel: rentedHome.unitLabel,
      estateName: rentedHome.estateName,
    };
  }
  const household = memberships.householdOf.find(
    (membership) =>
      membership.tenancyId === activeTenancyId &&
      membership.status === "ACTIVE",
  );
  if (household) {
    return {
      tenancyId: household.tenancyId,
      role: "MEMBER",
      permissions: household.permissions,
      unitLabel: household.unitLabel,
      estateName: household.estateName,
    };
  }
  return null;
}

/**
 * Permission gating between the owner and household members, decided from
 * the active home. This is for the interface only: it avoids offering what
 * the platform would refuse; the platform enforces every permission.
 */
export function can(
  tenantContext: TenantContext | null,
  action: TenantAction,
): boolean {
  if (tenantContext === null) {
    return false;
  }
  if (tenantContext.role === "OWNER") {
    return true;
  }
  const requirement = MEMBER_REQUIREMENTS[action];
  if (requirement === undefined) {
    return false;
  }
  return requirement === "ANY" || tenantContext.permissions.includes(requirement);
}

/** The signed-in user's context in the active home, from the session. */
export function useTenantContext(): TenantContext | null {
  const memberships = useSessionStore((session) => session.memberships);
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useMemo(
    () => resolveTenantContext(memberships, activeTenancyId),
    [memberships, activeTenancyId],
  );
}

/**
 * Whether the signed-in user may do something in the active home. Without
 * a session (design preview only) everything is shown.
 */
export function useCan(action: TenantAction): boolean {
  const tenantContext = useTenantContext();
  if (tenantContext === null) {
    return environment.designPreview;
  }
  return can(tenantContext, action);
}

interface CanProps {
  action: TenantAction;
  children: ReactNode;
  /** Shown instead when the user lacks the action; nothing by default. */
  fallback?: ReactNode;
}

/** Renders its children only for a user who may do `action`: gated elements are removed, not disabled. */
export function Can({ action, children, fallback = null }: CanProps) {
  return useCan(action) ? children : fallback;
}
