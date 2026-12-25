import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { PayoutAccountScreen } from "./screens/PayoutAccountScreen";
import { PayoutChangedScreen } from "./screens/PayoutChangedScreen";
import { PayoutSavedScreen } from "./screens/PayoutSavedScreen";
import { PayoutSetupScreen } from "./screens/PayoutSetupScreen";
import { SettlementsScreen } from "./screens/SettlementsScreen";

/**
 * Payout account set-up, overview, change and settlements (109–110,
 * 133–135).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const payoutScreens: Partial<Record<LandlordRouteName, ComponentType>> =
  {
    PayoutSetup: PayoutSetupScreen,
    PayoutSaved: PayoutSavedScreen,
    PayoutAccount: PayoutAccountScreen,
    PayoutChanged: PayoutChangedScreen,
    Settlements: SettlementsScreen,
  };
