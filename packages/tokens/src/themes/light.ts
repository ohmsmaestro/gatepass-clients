import {
  coreColors,
  lineColors,
  onDarkColors,
  powerColors,
  statusColors,
  textColors,
} from "../colors";

/**
 * A colour scheme is the set of semantic colours a screen draws with.
 * Dark screens are a scheme, never ad-hoc colours in a component.
 */
export interface ColorScheme {
  name: string;
  background: string;
  surface: string;
  surfaceAlternate: string;
  border: string;
  hairline: string;
  textPrimary: string;
  textSecondary: string;
  textLabel: string;
  textPlaceholder: string;
  actionBackground: string;
  actionText: string;
  accent: string;
  focusRing: string;
  status: {
    allow: StatusColorSet;
    check: StatusColorSet;
    deny: StatusColorSet;
    neutral: StatusColorSet;
  };
}

export interface StatusColorSet {
  solid: string;
  text: string;
  background: string;
  border: string;
}

/** Paper background with white cards: the default of tenant and landlord. */
export const lightScheme: ColorScheme = {
  name: "light",
  background: coreColors.paper,
  surface: coreColors.surface,
  surfaceAlternate: coreColors.surfaceAlternate,
  border: lineColors.border,
  hairline: lineColors.hairline,
  textPrimary: textColors.primary,
  textSecondary: textColors.secondary,
  textLabel: textColors.label,
  textPlaceholder: textColors.placeholder,
  actionBackground: coreColors.green,
  actionText: textColors.onGreen,
  accent: coreColors.green,
  focusRing: lineColors.focusRing,
  status: statusColors,
};

/** Night-green screens: splash, app lock, welcome, hero areas. */
export const brandScheme: ColorScheme = {
  name: "brand",
  background: coreColors.nightGreen,
  surface: onDarkColors.panel,
  surfaceAlternate: onDarkColors.inset,
  border: onDarkColors.divider,
  hairline: onDarkColors.divider,
  textPrimary: coreColors.white,
  textSecondary: onDarkColors.text,
  textLabel: onDarkColors.textStrong,
  textPlaceholder: onDarkColors.textMuted,
  actionBackground: coreColors.lime,
  actionText: textColors.onLime,
  accent: coreColors.lime,
  focusRing: coreColors.lime,
  status: statusColors,
};

/** Green success result screens. */
export const successScheme: ColorScheme = {
  ...brandScheme,
  name: "success",
  background: coreColors.green,
  surface: onDarkColors.ring,
  surfaceAlternate: onDarkColors.ring,
  border: onDarkColors.ringLight,
  hairline: onDarkColors.ringLight,
  actionBackground: coreColors.white,
  actionText: coreColors.green,
};

/** Buy-power screens of the tenant app. */
export const powerScheme: ColorScheme = {
  ...brandScheme,
  name: "power",
  background: powerColors.background,
  surface: powerColors.backgroundRaised,
  surfaceAlternate: powerColors.backgroundRaised,
  border: powerColors.backgroundRaised,
  hairline: powerColors.backgroundRaised,
  textPrimary: powerColors.cream,
  textSecondary: powerColors.creamMuted,
  textLabel: powerColors.creamMuted,
  textPlaceholder: powerColors.creamMuted,
  actionBackground: powerColors.gold,
  actionText: powerColors.background,
  accent: powerColors.gold,
  focusRing: powerColors.gold,
};
