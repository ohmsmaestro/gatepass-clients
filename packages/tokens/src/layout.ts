/** Spacing, radius, size and motion tokens shared by the mobile apps. */

/** 4-point spacing scale. */
export const spacing = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  extraLarge: 20,
  doubleExtraLarge: 24,
  tripleExtraLarge: 32,
  /** Horizontal screen margin on standard screens. */
  screenMargin: 20,
  /** Horizontal margin on auth, flow and result screens. */
  flowMargin: 24,
  sectionGap: 16,
  dashboardGap: 24,
  cardPadding: 16,
} as const;

export const radii = {
  hero: 28,
  sheet: 28,
  card: 20,
  button: 16,
  field: 16,
  tile: 12,
  small: 10,
  pill: 999,
} as const;

export const sizes = {
  /** Minimum touch target; smaller visuals are extended with `hitSlop`. */
  touchTarget: 48,
  primaryButton: 52,
  secondaryButton: 48,
  field: 54,
  otpBox: 60,
  keypadKey: 64,
  iconButton: 44,
  tabBar: 84,
  resultBadge: 96,
  pinDot: 14,
  switchWidth: 48,
  switchHeight: 28,
  /** Lime logo tile on the splash (radius 28). */
  logoTile: 96,
  /** Small logo tile beside the wordmark. */
  logoTileSmall: 36,
  avatar: 72,
  avatarSmall: 44,
  checkbox: 24,
  progressBar: 4,
  segmentedControl: 48,
  icon: 24,
  iconSmall: 18,
} as const;

export const motion = {
  pressScale: 0.97,
  pressDurationMilliseconds: 80,
  resultPopDurationMilliseconds: 700,
  shakeStepMilliseconds: 50,
  shakeDistance: 10,
  staggerStepMilliseconds: 60,
  easing: [0.2, 0.8, 0.2, 1] as const,
} as const;
