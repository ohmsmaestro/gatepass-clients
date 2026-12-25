import { type ReactNode, useEffect } from "react";
import { type TenantAction, useCan } from "../../lib/access";
import { redirectHomeWithoutAccess } from "./deepLinks";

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
  /**
   * Shown instead when the user lacks the permission. Without one, the
   * user is sent Home with "You don’t have access to that for House 12."
   */
  fallback?: ReactNode;
}

/**
 * Renders a screen only for a user who holds `permission` in the active
 * home; anyone else lands on Home with a toast (TEN-103). For the
 * interface only: the platform enforces every permission.
 */
export function RequirePermission({
  permission,
  children,
  fallback,
}: RequirePermissionProps) {
  const isAllowed = useCan(PERMISSION_ACTIONS[permission]);
  const shouldRedirect = !isAllowed && fallback === undefined;

  useEffect(() => {
    if (shouldRedirect) {
      redirectHomeWithoutAccess();
    }
  }, [shouldRedirect]);

  if (isAllowed) {
    return children;
  }
  return fallback ?? null;
}
