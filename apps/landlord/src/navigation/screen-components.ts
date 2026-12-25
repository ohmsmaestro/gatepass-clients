import { DesignPlaceholderRoute } from "@gatepass/mobile-shell";
import type { ComponentType } from "react";
import { authScreens } from "../features/auth";
import { payoutScreens } from "../features/payout";
import { registrationScreens } from "../features/registration";
import type { LandlordRouteName } from "./types";

/**
 * Route name → real screen, for every route that has been built. A feature
 * adds its screens here by exporting a `…Screens` map from its `index.ts`.
 */
const builtScreens: Partial<Record<LandlordRouteName, ComponentType>> = {
  ...authScreens,
  ...registrationScreens,
  ...payoutScreens,
};

/**
 * The component a navigator registers for a route: the real screen when it
 * is built, otherwise the design placeholder that cites the artboard.
 */
export function screenComponentFor(routeName: string): ComponentType {
  return builtScreens[routeName as LandlordRouteName] ?? DesignPlaceholderRoute;
}

/** Whether the real screen of a route exists yet. */
export function isRouteBuilt(routeName: string): boolean {
  return routeName in builtScreens;
}
