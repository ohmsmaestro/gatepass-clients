import type { ParamListBase } from "@react-navigation/native";
import { createNavigationContainerRef } from "@react-navigation/native";

/** The container ref: the design-preview route list and stack resets use it. */
export const navigationRef = createNavigationContainerRef<ParamListBase>();
