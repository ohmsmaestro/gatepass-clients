import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { PayoutSavedScreen } from "./screens/PayoutSavedScreen";
import { PayoutSetupScreen } from "./screens/PayoutSetupScreen";

/** Route name → screen, for the routes this feature has built. */
export const payoutScreens: Partial<Record<LandlordRouteName, ComponentType>> =
  {
    PayoutSetup: PayoutSetupScreen,
    PayoutSaved: PayoutSavedScreen,
  };
