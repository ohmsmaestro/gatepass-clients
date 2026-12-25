import type { Config } from "tailwindcss";
import { consoleColors, coreColors } from "./colors";
import { webFontStacks } from "./typography";

/**
 * Tailwind CSS v3 preset for the estate console
 * (estate ARCHITECTURE section 7). The console uses the canvas font
 * families and the neutrals measured on the web artboards.
 */
const gatepassTailwindPreset = {
  content: [],
  theme: {
    fontFamily: {
      body: [...webFontStacks.interface],
      display: [...webFontStacks.interface],
      figure: [...webFontStacks.numeric],
    },
    extend: {
      colors: {
        ink: { DEFAULT: consoleColors.ink, brand: coreColors.ink },
        paper: {
          DEFAULT: consoleColors.page,
          brand: coreColors.paper,
          side: consoleColors.sidebar,
          hover: consoleColors.rowHover,
          active: consoleColors.navigationActive,
          selected: consoleColors.rowSelected,
          unread: consoleColors.unreadTint,
        },
        line: {
          DEFAULT: consoleColors.line,
          soft: consoleColors.lineSoft,
          dashed: consoleColors.lineDashed,
        },
        content: {
          DEFAULT: consoleColors.ink,
          secondary: consoleColors.textSecondary,
          muted: consoleColors.textMuted,
          nav: consoleColors.textNavigation,
          label: consoleColors.textLabel,
        },
        primary: { ...consoleColors.primaryScale },
        lime: { DEFAULT: coreColors.lime },
        night: { DEFAULT: coreColors.nightGreen },
        success: {
          bg: consoleColors.success.background,
          fg: consoleColors.success.text,
          strong: consoleColors.success.strong,
          dot: consoleColors.success.dot,
        },
        warning: {
          bg: consoleColors.warning.background,
          fg: consoleColors.warning.text,
          strong: consoleColors.warning.strong,
          dot: consoleColors.warning.dot,
        },
        danger: {
          bg: consoleColors.danger.background,
          fg: consoleColors.danger.text,
          strong: consoleColors.danger.strong,
          button: consoleColors.danger.button,
          "button-hover": consoleColors.danger.buttonHover,
          badge: consoleColors.danger.badge,
        },
        info: {
          bg: consoleColors.info.background,
          fg: consoleColors.info.text,
        },
        purple: {
          bg: consoleColors.purple.background,
          fg: consoleColors.purple.text,
        },
        neutral: {
          bg: consoleColors.neutral.background,
          fg: consoleColors.neutral.text,
          badge: consoleColors.neutral.badge,
        },
        "switch-locked": consoleColors.switchLocked,
        chart: { ...consoleColors.chart },
        scrim: { ...consoleColors.scrim },
      },
      fontSize: {
        tiny: ["11px", "16px"],
        sm: ["12px", "18px"],
        base: ["13px", "20px"],
        md: ["14px", "20px"],
        title: ["22px", "28px"],
        stat: ["26px", "30px"],
        hero: ["34px", "40px"],
      },
      borderRadius: {
        xs: "4px",
        sm: "6px",
        DEFAULT: "8px",
        md: "10px",
        lg: "12px",
        xl: "14px",
        "2xl": "16px",
        "3xl": "18px",
        pill: "999px",
      },
      spacing: {
        sidebar: "240px",
        topbar: "52px",
        control: "34px",
        field: "38px",
        chip: "30px",
        navrow: "32px",
      },
      width: { drawer: "460px", "drawer-sm": "440px" },
      boxShadow: {
        overlay: "0 24px 60px rgba(16,24,20,.18)",
        toast: "0 12px 32px rgba(16,24,20,.28)",
      },
      transitionTimingFunction: { gp: "cubic-bezier(.2,.8,.2,1)" },
      ringColor: { focus: consoleColors.primaryScale[400] },
    },
  },
} satisfies Config;

export default gatepassTailwindPreset;
