export * from "./colors";
export * from "./typography";
export * from "./layout";
export * from "./themes/light";
export * from "./themes/guard-dark";

import { guardDarkScheme } from "./themes/guard-dark";
import {
  brandScheme,
  lightScheme,
  powerScheme,
  successScheme,
} from "./themes/light";

export const colorSchemes = {
  light: lightScheme,
  brand: brandScheme,
  success: successScheme,
  power: powerScheme,
  guardDark: guardDarkScheme,
} as const;

export type ColorSchemeName = keyof typeof colorSchemes;
