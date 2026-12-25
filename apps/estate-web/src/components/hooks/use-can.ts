import type { ConsoleArea, ConsoleRole } from "@/api/interfaces/auth";
import AuthContext from "@/context/auth-context";

/**
 * Whether the signed-in role holds an area (`GATES`, `GUARDS`, `PEOPLE`,
 * `MONEY`, `SETTINGS`): `const canSeeMoney = useCan("MONEY")`. For the
 * interface only; the platform enforces every permission (`x-roles`).
 */
export function useCan(area: ConsoleArea): boolean {
  const { can } = AuthContext.useContainer();
  return can(area);
}

/** Roles that may close an emergency alert (estate SYSTEM_DESIGN section 4). */
const EMERGENCY_CLOSE_ROLES: readonly ConsoleRole[] = [
  "ESTATE_MANAGER",
  "SECURITY_LEAD",
];

/**
 * Whether the signed-in role may close an incident. Any role with Gates &
 * incidents closes an ordinary incident; an emergency alert (category
 * `EMERGENCY`) is closed by an estate manager or a security lead only
 * (D-44). The one rule that names roles rather than an area (ADR-10).
 */
export function useCanCloseIncident(isEmergency: boolean): boolean {
  const { can, membership } = AuthContext.useContainer();
  if (!can("GATES") || !membership) {
    return false;
  }
  return !isEmergency || EMERGENCY_CLOSE_ROLES.includes(membership.role);
}
