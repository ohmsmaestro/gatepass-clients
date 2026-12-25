import type { ReactNode } from "react";

/**
 * Permissions a route can require (tenant ARCHITECTURE section 3, rule 7).
 * The wrappers read `useCan()` from the session store once memberships are
 * loaded; in M0 they render their children unchanged.
 */
export type TenantPermission = "OWNER" | "PASSES" | "BUY_POWER";

interface RequirePermissionProps {
  permission: TenantPermission;
  children: ReactNode;
}

export function RequirePermission({ children }: RequirePermissionProps) {
  return <>{children}</>;
}
