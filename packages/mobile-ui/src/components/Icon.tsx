import type { ReactNode } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";

export type IconName =
  | "bank"
  | "bell"
  | "building"
  | "chat"
  | "check"
  | "chevronDown"
  | "chevronLeft"
  | "chevronRight"
  | "clock"
  | "close"
  | "eye"
  | "eyeOff"
  | "gate"
  | "home"
  | "lock"
  | "phone"
  | "search"
  | "shieldCheck"
  | "warning";

interface IconProps {
  name: IconName;
  /** Edge length in points; the icons are drawn on a 24-unit grid. */
  size?: number;
  /** Defaults to the scheme's primary text colour. */
  color?: string;
  strokeWidth?: number;
}

const ICON_GRID = 24;
const DEFAULT_STROKE_WIDTH = 2;

function iconShapes(name: IconName): ReactNode {
  switch (name) {
    case "bank":
      return (
        <>
          <Path d="M3 9.5l9-5.5 9 5.5" />
          <Path d="M4 9.5h16" />
          <Path d="M6.5 10v7M10.2 10v7M13.8 10v7M17.5 10v7" />
          <Path d="M3.5 20h17" />
          <Path d="M5 17h14" />
        </>
      );
    case "building":
      return (
        <>
          <Path d="M5 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v16" />
          <Path d="M15 10h3a1 1 0 0 1 1 1v10" />
          <Path d="M3 21h18" />
          <Path d="M8.5 8h3M8.5 12h3M8.5 16h3" />
        </>
      );
    case "bell":
      return (
        <>
          <Path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" />
          <Path d="M10 20a2 2 0 0 0 4 0" />
        </>
      );
    case "chat":
      return (
        <Path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" />
      );
    case "check":
      return <Path d="M5 12.5l4.5 4.5L19 7.5" />;
    case "chevronDown":
      return <Path d="M6 9l6 6 6-6" />;
    case "chevronLeft":
      return <Path d="M15 18l-6-6 6-6" />;
    case "chevronRight":
      return <Path d="M9 18l6-6-6-6" />;
    case "clock":
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 7v5l3 2" />
        </>
      );
    case "close":
      return <Path d="M6 6l12 12M18 6L6 18" />;
    case "eye":
      return (
        <>
          <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <Circle cx={12} cy={12} r={3} />
        </>
      );
    case "eyeOff":
      return (
        <>
          <Path d="M3 3l18 18" />
          <Path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2" />
          <Path d="M6.6 6.6C3.9 8.3 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1" />
          <Path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </>
      );
    case "gate":
      return (
        <>
          <Path d="M5 21V11a7 7 0 0 1 14 0v10" />
          <Path d="M9 21v-9.5a3 3 0 0 1 6 0V21" />
          <Path d="M3 21h18" />
        </>
      );
    case "home":
      return (
        <Path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-8z" />
      );
    case "lock":
      return (
        <>
          <Rect x={5} y={11} width={14} height={9} rx={2} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      );
    case "phone":
      return (
        <>
          <Rect x={7} y={2.5} width={10} height={19} rx={2.5} />
          <Path d="M11 18.5h2" />
        </>
      );
    case "search":
      return (
        <>
          <Circle cx={11} cy={11} r={6.5} />
          <Path d="M16 16l4.5 4.5" />
        </>
      );
    case "shieldCheck":
      return (
        <>
          <Path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6L12 3z" />
          <Path d="M8.8 12.2l2.3 2.3 4.2-4.5" />
        </>
      );
    case "warning":
      return (
        <>
          <Path d="M12 3.5l9.5 16.5h-19L12 3.5z" />
          <Path d="M12 10v4.5" />
          <Path d="M12 17.5v.01" />
        </>
      );
  }
}

/** Line icon on the design's 24-unit grid. Decorative: labels go on the control. */
export function Icon({
  name,
  size,
  color,
  strokeWidth = DEFAULT_STROKE_WIDTH,
}: IconProps) {
  const theme = useTheme();
  const edgeLength = size ?? theme.sizes.icon;
  return (
    <Svg
      width={edgeLength}
      height={edgeLength}
      viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`}
      fill="none"
      stroke={color ?? theme.colors.textPrimary}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {iconShapes(name)}
    </Svg>
  );
}
