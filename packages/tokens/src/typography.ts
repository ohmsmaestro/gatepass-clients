/**
 * Type tokens. Manrope is the interface family; Space Grotesk is used for
 * money, gate codes, tokens, references, account numbers and countdowns.
 */

export const fontFamilies = {
  interface: "Manrope",
  numeric: "Space Grotesk",
} as const;

/**
 * Font names as registered by `@expo-google-fonts/*` in the mobile apps.
 * React Native selects a weight by family name, not by `fontWeight`.
 */
export const mobileFontNames = {
  interface: {
    regular: "Manrope_400Regular",
    medium: "Manrope_500Medium",
    semiBold: "Manrope_600SemiBold",
    bold: "Manrope_700Bold",
    extraBold: "Manrope_800ExtraBold",
  },
  numeric: {
    medium: "SpaceGrotesk_500Medium",
    semiBold: "SpaceGrotesk_600SemiBold",
    bold: "SpaceGrotesk_700Bold",
  },
} as const;

/**
 * CSS stacks for the web console. The "Variable" names are the families
 * registered by the self-hosted @fontsource-variable packages.
 */
export const webFontStacks = {
  interface: [
    "Manrope Variable",
    "Manrope",
    "ui-sans-serif",
    "system-ui",
    "sans-serif",
  ],
  numeric: [
    "Space Grotesk Variable",
    "Space Grotesk",
    "Manrope Variable",
    "ui-sans-serif",
    "sans-serif",
  ],
} as const;

/** Mobile type scale in points (the 390 × 844 artboards are 1 px = 1 pt). */
export const fontSizes = {
  heroAmount: 34,
  largeTitle: 32,
  flowHeading: 28,
  heading: 24,
  statistic: 22,
  section: 18,
  headerTitle: 17,
  bodyLarge: 16,
  body: 15,
  bodySmall: 14,
  label: 13,
  meta: 12,
  tabLabel: 11,
  gateCode: 36,
  verdictWord: 56,
} as const;

export const letterSpacing = {
  heading: -0.5,
  code: 4,
  eyebrow: 1.2,
} as const;
