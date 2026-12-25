/**
 * Colour tokens from the design canvas note and the measured artboards.
 * This package is the only place in the workspace that holds raw hex values.
 */

/** Canvas-level brand colours. */
export const coreColors = {
  ink: "#0F1B17",
  paper: "#F4F3EE",
  green: "#0E5C3F",
  nightGreen: "#0C2E23",
  lime: "#D4F57A",
  white: "#FFFFFF",
  surface: "#FFFFFF",
  surfaceAlternate: "#F9F8F4",
  surfaceRead: "#FAFAF7",
} as const;

/** Text and line colours of the light mobile screens. */
export const textColors = {
  primary: "#0F1B17",
  secondary: "#5B6660",
  label: "#3D4842",
  eyebrow: "#6B746F",
  placeholder: "#9AA29E",
  onGreen: "#FFFFFF",
  onLime: "#0F1B17",
} as const;

export const lineColors = {
  border: "#E6E4DC",
  hairline: "#EFEDE6",
  dashed: "#C9C6BB",
  track: "#DEDBD2",
  focusRing: "#3E8E6B",
} as const;

/** Text and surfaces used on the night-green screens and hero cards. */
export const onDarkColors = {
  textStrong: "#CFE6DA",
  text: "#BFD8CC",
  textSoft: "#B8CCC3",
  textMuted: "#9FB3AA",
  panel: "#123A2D",
  inset: "#133D2F",
  divider: "#1E4436",
  accent: "#174536",
  ring: "#1C7152",
  ringDark: "#1A4A3A",
  ringLight: "#2D6A53",
} as const;

/**
 * Status colours. `solid` is the canvas token (Allow / Check / Deny);
 * `text` on `background` is the pill pairing the screens draw.
 */
export const statusColors = {
  allow: {
    solid: "#12804F",
    text: "#0B6B40",
    background: "#E3F3EA",
    tint: "#E8F1EC",
    border: "#12804F",
  },
  check: {
    solid: "#B45309",
    text: "#8A4B08",
    background: "#FDF1DC",
    tint: "#FDF1DC",
    border: "#F5B544",
  },
  deny: {
    solid: "#B42318",
    text: "#9A1C12",
    background: "#FDE8E7",
    tint: "#FDE8E7",
    border: "#B42318",
  },
  neutral: {
    solid: "#5B6660",
    text: "#3D4842",
    background: "#EFEDE6",
    tint: "#F4F3EE",
    border: "#E6E4DC",
  },
} as const;

export type StatusTone = keyof typeof statusColors;

export const accentColors = {
  purple: { text: "#4B3C8F", background: "#ECE9F7" },
  navy: { text: "#2A3F78", background: "#EEF0F6" },
  blue: { text: "#1D5F8A", background: "#E6F1F8" },
  pink: { text: "#8F2457", background: "#FDE8F1" },
  /** Message-bubble preview: what the tenant will receive. */
  bubble: { text: "#14301F", background: "#E7F6DC" },
  whatsApp: "#25D366",
  unreadDot: "#E5484D",
  scrim: "rgba(8,20,16,0.5)",
} as const;

/** Buy-power screens (tenant 46) and the offline banner (tenant 30). */
export const powerColors = {
  background: "#1B1406",
  backgroundRaised: "#2E2410",
  gold: "#F7C568",
  cream: "#FFFBF2",
  creamMuted: "#F6EBD3",
  offlineBannerBackground: "#2A2207",
  offlineBannerText: "#F7C568",
} as const;

/** Measured neutrals and badge pairs of the estate console artboards (150–207). */
export const consoleColors = {
  ink: "#101814",
  page: "#F6F6F3",
  sidebar: "#FBFBF9",
  rowHover: "#FAFAF8",
  navigationActive: "#EDEDE7",
  rowSelected: "#F3F8F5",
  unreadTint: "#F7FAF8",
  line: "#E8E7E1",
  lineSoft: "#F0EFEA",
  lineDashed: "#D3D2CB",
  textSecondary: "#5E6862",
  textMuted: "#8B948F",
  textNavigation: "#4A544F",
  textLabel: "#3D4842",
  primaryScale: {
    50: "#F3F8F5",
    100: "#E7F3EC",
    200: "#B9D9C8",
    300: "#7DB89A",
    400: "#3E8E6B",
    500: "#0E5C3F",
    600: "#0B4D35",
    700: "#0C2E23",
  },
  success: {
    background: "#E7F3EC",
    text: "#0B6B40",
    strong: "#12804F",
    dot: "#3BE08A",
  },
  warning: {
    background: "#FCF1DE",
    text: "#8A4B08",
    strong: "#B45309",
    dot: "#D98A0B",
  },
  danger: {
    background: "#FCE9E7",
    text: "#A3200F",
    strong: "#B42318",
    button: "#C0281A",
    buttonHover: "#A3200F",
    badge: "#E5484D",
  },
  info: { background: "#ECEFF6", text: "#2A3F78" },
  purple: { background: "#EEEBF7", text: "#4B3C8F" },
  neutral: { background: "#F0EFEA", text: "#5E6862", badge: "#EAE9E3" },
  switchLocked: "#8FB5A5",
  chart: { 1: "#3E8E6B", 2: "#7DB89A", 3: "#B9D9C8", 4: "#D6E8DF" },
  scrim: {
    drawer: "rgba(16,24,20,.24)",
    modal: "rgba(16,24,20,.32)",
    search: "rgba(16,24,20,.40)",
  },
} as const;
