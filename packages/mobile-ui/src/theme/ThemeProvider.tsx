import {
  type ColorScheme,
  type ColorSchemeName,
  colorSchemes,
  fontSizes,
  guardDarkSizes,
  letterSpacing,
  mobileFontNames,
  motion,
  radii,
  sizes,
  spacing,
} from "@gatepass/tokens";
import { createContext, type ReactNode, useContext, useMemo } from "react";

export interface Theme {
  schemeName: ColorSchemeName;
  colors: ColorScheme;
  fonts: typeof mobileFontNames;
  fontSizes: typeof fontSizes;
  letterSpacing: typeof letterSpacing;
  spacing: typeof spacing;
  radii: typeof radii;
  sizes: typeof sizes;
  motion: typeof motion;
  /**
   * How far the phone's text-size setting may enlarge text, when the
   * scheme caps it (guard: 1.15, so the layouts match the artboards).
   * `undefined` leaves the system setting as it is.
   */
  maximumFontSizeMultiplier: number | undefined;
}

function buildTheme(schemeName: ColorSchemeName): Theme {
  return {
    schemeName,
    colors: colorSchemes[schemeName],
    fonts: mobileFontNames,
    fontSizes,
    letterSpacing,
    spacing,
    radii,
    sizes,
    motion,
    maximumFontSizeMultiplier:
      schemeName === "guardDark"
        ? guardDarkSizes.maximumFontSizeMultiplier
        : undefined,
  };
}

const ThemeContext = createContext<Theme>(buildTheme("light"));

interface ThemeProviderProps {
  /** `light` for tenant and landlord, `guardDark` for the guard app. */
  scheme?: ColorSchemeName;
  children: ReactNode;
}

/**
 * Sets the colour scheme for everything below it. Nest a second provider to
 * draw one screen or card in another scheme (`brand`, `success`, `power`).
 */
export function ThemeProvider({
  scheme = "light",
  children,
}: ThemeProviderProps) {
  const theme = useMemo(() => buildTheme(scheme), [scheme]);
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
