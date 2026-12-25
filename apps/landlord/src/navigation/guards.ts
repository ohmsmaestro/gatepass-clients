import type { LandlordRouteName } from "./types";

/**
 * Route → required action (role gating between landlord and caretaker).
 * Filled in with the access tickets; a route that is absent is open to
 * every signed-in role. The backend still enforces every permission.
 */
export type LandlordAction = string;

export const routeRequiredActions: Partial<
  Record<LandlordRouteName, LandlordAction>
> = {};
