import {
  type ParamListBase,
  createNavigationContainerRef,
} from "@react-navigation/native";

/** The navigation container, for code that runs outside any screen. */
export const navigationRef = createNavigationContainerRef<ParamListBase>();
