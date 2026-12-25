import { createDesignRouteRegistry } from "@gatepass/mobile-shell";
import { tenantNavigators, tenantRoutes } from "./route-map";

/** The navigation map of this app, indexed for the navigators and placeholders. */
export const tenantRouteRegistry = createDesignRouteRegistry(
  tenantNavigators,
  tenantRoutes,
);
