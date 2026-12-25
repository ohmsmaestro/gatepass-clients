import type { LandlordAction } from "../../navigation/guards";

/**
 * Role gating between landlord and caretaker. Reads the caller's allowed
 * actions (from `/auth/me`) once the session tickets land; in M0 nothing
 * is restricted. This is for the interface only: the backend enforces
 * every permission.
 */
export function can(
  allowedActions: readonly LandlordAction[] | null,
  action: LandlordAction,
): boolean {
  return allowedActions === null || allowedActions.includes(action);
}
