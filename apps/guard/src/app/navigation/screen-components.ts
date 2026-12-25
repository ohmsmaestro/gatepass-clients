import { DesignPlaceholderRoute } from "@gatepass/mobile-shell";
import type { ComponentType } from "react";
import { setupScreens } from "../../features/setup";
import { signinScreens } from "../../features/signin";
import type { GuardRouteName } from "./routes";

/**
 * Route name → real screen, for every route that has been built. A feature
 * adds its screens here by exporting a `…Screens` map from its `index.ts`.
 */
const builtScreens: Partial<Record<GuardRouteName, ComponentType>> = {
  ...setupScreens,
  ...signinScreens,
};

/**
 * The component a navigator registers for a route: the real screen when it
 * is built, otherwise the design placeholder that cites the artboard.
 */
export function screenComponentFor(routeName: string): ComponentType {
  return builtScreens[routeName as GuardRouteName] ?? DesignPlaceholderRoute;
}
