import type { ColorScheme } from "./light";

/**
 * Guard app dark theme, as drawn on artboards 67–99
 * (guard ARCHITECTURE section 13). Built for outdoor readability.
 */
export const guardDarkColors = {
  background: {
    app: "#0A0F0D",
    card: "#151D1A",
    cardAlternate: "#141A17",
  },
  border: { subtle: "#232C28", strong: "#26332D" },
  text: {
    primary: "#FFFFFF",
    primarySoft: "#F2F5F3",
    secondary: "#9FB3AA",
    tertiary: "#8E9C95",
    onBrand: "#05140C",
  },
  brand: { green: "#3DCF85", greenTint: "#12301F" },
  warning: {
    foreground: "#F7C568",
    foregroundAlternate: "#F2B95A",
    background: "#2A2207",
    backgroundAlternate: "#221B0C",
  },
  danger: {
    foreground: "#FF8A80",
    foregroundAlternate: "#FF7A6E",
    foregroundSoft: "#F87171",
    background: "#3A1512",
    backgroundAlternate: "#2A1210",
    solid: "#B42318",
  },
  verdict: {
    allowBackground: "#0B6B40",
    checkBackground: "#B45309",
    denyBackground: "#B42318",
    cardBackground: "#FFFFFF",
    cardText: "#0F1B17",
    cardTextSecondary: "#5B6660",
    cardTile: "#F4F3EE",
    stripAmber: "#FDF1DC",
    stripGreen: "#E3F3EA",
    stripRed: "#FDE8E7",
  },
} as const;

export const guardDarkSizes = {
  button: 52,
  verdictButton: 64,
  keypadKey: 52,
  field: 64,
  sosButton: 168,
  verdictIcon: 96,
  minimumHit: 48,
  /** Font scaling cap so layouts match the artboards. */
  maximumFontSizeMultiplier: 1.15,
} as const;

export const guardDarkScheme: ColorScheme = {
  name: "guardDark",
  background: guardDarkColors.background.app,
  surface: guardDarkColors.background.card,
  surfaceAlternate: guardDarkColors.background.cardAlternate,
  border: guardDarkColors.border.subtle,
  hairline: guardDarkColors.border.subtle,
  textPrimary: guardDarkColors.text.primary,
  textSecondary: guardDarkColors.text.secondary,
  textLabel: guardDarkColors.text.primarySoft,
  textPlaceholder: guardDarkColors.text.tertiary,
  actionBackground: guardDarkColors.brand.green,
  actionText: guardDarkColors.text.onBrand,
  accent: guardDarkColors.brand.green,
  focusRing: guardDarkColors.brand.green,
  status: {
    allow: {
      solid: guardDarkColors.verdict.allowBackground,
      text: guardDarkColors.brand.green,
      background: guardDarkColors.brand.greenTint,
      border: guardDarkColors.brand.green,
    },
    check: {
      solid: guardDarkColors.verdict.checkBackground,
      text: guardDarkColors.warning.foreground,
      background: guardDarkColors.warning.background,
      border: guardDarkColors.warning.foregroundAlternate,
    },
    deny: {
      solid: guardDarkColors.verdict.denyBackground,
      text: guardDarkColors.danger.foreground,
      background: guardDarkColors.danger.background,
      border: guardDarkColors.danger.foregroundSoft,
    },
    neutral: {
      solid: guardDarkColors.text.tertiary,
      text: guardDarkColors.text.secondary,
      background: guardDarkColors.background.cardAlternate,
      border: guardDarkColors.border.strong,
    },
  },
};
