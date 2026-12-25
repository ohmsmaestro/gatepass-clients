import { DesignPlaceholderRoute } from "@gatepass/mobile-shell";
import type { ComponentType } from "react";
import { incidentScreens } from "../../features/incident";
import { menuScreens } from "../../features/menu";
import { onsiteScreens } from "../../features/onsite";
import { scanScreens } from "../../features/scan";
import { setupScreens } from "../../features/setup";
import { signinScreens } from "../../features/signin";
import { sosScreens } from "../../features/sos";
import { syncScreens } from "../../features/sync";
import { verdictScreens } from "../../features/verdict";
import { walkinScreens } from "../../features/walkin";
import type { GuardRouteName } from "./routes";

/**
 * Route name → real screen, for every route that has been built. A feature
 * adds its screens here by exporting a `…Screens` map from its `index.ts`.
 */
const builtScreens: Partial<Record<GuardRouteName, ComponentType>> = {
  ...setupScreens,
  ...signinScreens,
  ...scanScreens,
  ...verdictScreens,
  ...walkinScreens,
  ...onsiteScreens,
  ...incidentScreens,
  ...sosScreens,
  ...syncScreens,
  ...menuScreens,
};

/**
 * The component a navigator registers for a route: the real screen when it
 * is built, otherwise the design placeholder that cites the artboard.
 */
export function screenComponentFor(routeName: string): ComponentType {
  return builtScreens[routeName as GuardRouteName] ?? DesignPlaceholderRoute;
}
