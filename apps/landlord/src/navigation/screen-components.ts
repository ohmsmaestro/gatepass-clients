import { DesignPlaceholderRoute } from "@gatepass/mobile-shell";
import type { ComponentType } from "react";
import { accountScreens } from "../features/account";
import { authScreens } from "../features/auth";
import { dashboardScreens } from "../features/dashboard";
import { disputesScreens } from "../features/disputes";
import { ledgerScreens } from "../features/ledger";
import { notificationsScreens } from "../features/notifications";
import { payoutScreens } from "../features/payout";
import { portfolioScreens } from "../features/portfolio";
import { registrationScreens } from "../features/registration";
import { remindersScreens } from "../features/reminders";
import { teamScreens } from "../features/team";
import { tenancyScreens } from "../features/tenancy";
import { withRequiredAction } from "./GuardedScreen";
import { routeRequiredActions } from "./guards";
import type { LandlordRouteName } from "./types";

/**
 * Route name → real screen, for every route that has been built. A feature
 * adds its screens here by exporting a `…Screens` map from its `index.ts`.
 */
const builtScreens: Partial<Record<LandlordRouteName, ComponentType>> = {
  ...authScreens,
  ...registrationScreens,
  ...payoutScreens,
  ...dashboardScreens,
  ...portfolioScreens,
  ...tenancyScreens,
  ...remindersScreens,
  ...ledgerScreens,
  ...disputesScreens,
  ...notificationsScreens,
  ...accountScreens,
  ...teamScreens,
};

/** One component per route, so a navigator never sees a new identity. */
const routeComponents = new Map<string, ComponentType>();

/**
 * The component a navigator registers for a route: the real screen when it
 * is built, otherwise the design placeholder that cites the artboard;
 * either one behind the route's required action (`guards.ts`).
 */
export function screenComponentFor(routeName: string): ComponentType {
  const knownComponent = routeComponents.get(routeName);
  if (knownComponent) {
    return knownComponent;
  }
  const screenComponent =
    builtScreens[routeName as LandlordRouteName] ?? DesignPlaceholderRoute;
  const requiredAction = routeRequiredActions[routeName as LandlordRouteName];
  const routeComponent = requiredAction
    ? withRequiredAction(requiredAction, screenComponent)
    : screenComponent;
  routeComponents.set(routeName, routeComponent);
  return routeComponent;
}

/** Whether the real screen of a route exists yet. */
export function isRouteBuilt(routeName: string): boolean {
  return routeName in builtScreens;
}
