import { createDesignRouteRegistry } from "@gatepass/mobile-shell";
import { guardNavigators, guardRoutes } from "./route-map";

/** The navigation map of this app, indexed for the navigators and placeholders. */
export const guardRouteRegistry = createDesignRouteRegistry(
  guardNavigators,
  guardRoutes,
);
