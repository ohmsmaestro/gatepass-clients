import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { DisputeResolvedScreen } from "./screens/DisputeResolvedScreen";
import { DisputeScreen } from "./screens/DisputeScreen";

/**
 * Payment dispute and its outcome (131–132).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const disputesScreens: Partial<
  Record<LandlordRouteName, ComponentType>
> = {
  Dispute: DisputeScreen,
  DisputeResolved: DisputeResolvedScreen,
};
