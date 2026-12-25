import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { DashboardScreen } from "./screens/DashboardScreen";

/**
 * Landlord dashboard (111).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const dashboardScreens: Partial<
  Record<LandlordRouteName, ComponentType>
> = {
  Dashboard: DashboardScreen,
};

export { useDashboard } from "./hooks/useDashboard";
