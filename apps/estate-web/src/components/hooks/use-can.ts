import type { ConsoleArea } from "@/api/interfaces/auth";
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
