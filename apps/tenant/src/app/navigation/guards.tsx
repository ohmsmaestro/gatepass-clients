import type { ReactNode } from "react";
import { type TenantAction, useCan } from "../../lib/access";

/**
 * Permissions a route can require (tenant ARCHITECTURE section 3, rule 7):
 * `OWNER` is the primary tenant; the others are household permissions the
 * owner always has.
 */
export type TenantPermission = "OWNER" | "PASSES" | "BUY_POWER";

const PERMISSION_ACTIONS: Record<TenantPermission, TenantAction> = {
  OWNER: "tenancy.manage",
  PASSES: "passes.manage",
  BUY_POWER: "power.buy",
};

interface RequirePermissionProps {
  permission: TenantPermission;
  children: ReactNode;
  /** Shown instead when the user lacks the permission; nothing by default. */
  fallback?: ReactNode;
}

/**
 * Renders a screen only for a user who holds `permission` in the active
 * home. For the interface only: the platform enforces every permission.
 */
export function RequirePermission({
  permission,
  children,
  fallback = null,
}: RequirePermissionProps) {
  return useCan(PERMISSION_ACTIONS[permission]) ? children : fallback;
}
