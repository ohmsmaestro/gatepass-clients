import { DesignPlaceholderRoute } from "@gatepass/mobile-shell";
import type { ComponentType } from "react";
import { AppLock, authScreens } from "../../features/auth";
import { homeScreens } from "../../features/home";
import { inviteScreens } from "../../features/invite";
import { onboardingScreens } from "../../features/onboarding";
import { passesScreens } from "../../features/passes";
import type { TenantRouteName } from "./routes";

/**
 * Route name → real screen, for every route that has been built. A feature
 * adds its screens here by exporting a `…Screens` map from its `index.ts`.
 */
const builtScreens: Partial<Record<TenantRouteName, ComponentType>> = {
  ...authScreens,
  ...inviteScreens,
  ...onboardingScreens,
  ...homeScreens,
  ...passesScreens,
  // In the finished app 04 is an overlay (see App.tsx); the route only
  // exists in design preview.
  AppLock,
};

/**
 * The component a navigator registers for a route: the real screen when it
 * is built, otherwise the design placeholder that cites the artboard.
 */
export function screenComponentFor(routeName: string): ComponentType {
  return builtScreens[routeName as TenantRouteName] ?? DesignPlaceholderRoute;
}

/** Whether the real screen of a route exists yet. */
export function isRouteBuilt(routeName: string): boolean {
  return routeName in builtScreens;
}
