import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { CaretakerInvitedScreen } from "./screens/CaretakerInvitedScreen";
import { CaretakersScreen } from "./screens/CaretakersScreen";

/**
 * Caretakers: list, invite, manage (138–139).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const teamScreens: Partial<Record<LandlordRouteName, ComponentType>> = {
  Caretakers: CaretakersScreen,
  CaretakerInvited: CaretakerInvitedScreen,
};
