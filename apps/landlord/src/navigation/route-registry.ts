import { createDesignRouteRegistry } from "@gatepass/mobile-shell";
import { landlordNavigators, landlordRoutes } from "./route-map";

/** The navigation map of this app, indexed for the navigators and placeholders. */
export const landlordRouteRegistry = createDesignRouteRegistry(
  landlordNavigators,
  landlordRoutes,
);
