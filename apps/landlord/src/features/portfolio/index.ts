import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { AddPropertyScreen } from "./screens/AddPropertyScreen";
import { AddUnitScreen } from "./screens/AddUnitScreen";
import { PropertiesScreen } from "./screens/PropertiesScreen";
import { PropertyAddedScreen } from "./screens/PropertyAddedScreen";
import { PropertyDetailScreen } from "./screens/PropertyDetailScreen";
import { UnitAddedScreen } from "./screens/UnitAddedScreen";

/**
 * Properties and units (112–117).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const portfolioScreens: Partial<
  Record<LandlordRouteName, ComponentType>
> = {
  Properties: PropertiesScreen,
  AddProperty: AddPropertyScreen,
  PropertyAdded: PropertyAddedScreen,
  PropertyDetail: PropertyDetailScreen,
  AddUnit: AddUnitScreen,
  UnitAdded: UnitAddedScreen,
};

export {
  useAssignedUnits,
  useProperties,
  usePropertyDetail,
  useUnitDetail,
  useUnitList,
} from "./hooks/useProperties";
export { HeroAmount } from "./components/HeroAmount";
export { TabScreenFrame } from "./components/TabScreenFrame";
export { UnitCodeTile } from "./components/UnitCodeTile";
export { UnitRentRow } from "./components/UnitRentRow";
export {
  collectionSegments,
  formatCycleLabel,
  rentStatusPresentation,
} from "./model/rentStatus";
