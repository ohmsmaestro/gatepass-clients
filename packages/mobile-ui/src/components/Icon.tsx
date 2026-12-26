import type { ReactNode } from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";

export type IconName =
  | "bank"
  | "bell"
  | "bolt"
  | "building"
  | "calendar"
  | "camera"
  | "call"
  | "card"
  | "cash"
  | "chat"
  | "check"
  | "chevronDown"
  | "chevronLeft"
  | "chevronRight"
  | "clock"
  | "close"
  | "copy"
  | "document"
  | "download"
  | "eye"
  | "eyeOff"
  | "gate"
  | "gear"
  | "home"
  | "image"
  | "info"
  | "lineChart"
  | "lock"
  | "mapPin"
  | "message"
  | "minus"
  | "moreHorizontal"
  | "pencil"
  | "people"
  | "person"
  | "phone"
  | "plus"
  | "receipt"
  | "refresh"
  | "repeat"
  | "search"
  | "share"
  | "shieldCheck"
  | "signOut"
  | "ticket"
  | "trash"
  | "upload"
  | "warning";

interface IconProps {
  name: IconName;
  /** Edge length in points; the icons are drawn on a 24-unit grid. */
  size?: number;
  /** Defaults to the scheme's primary text colour. */
  color?: string;
  strokeWidth?: number;
  /** Fills the closed shapes, e.g. the pale fill of the current tab's icon. */
  fillColor?: string;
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
    case "camera":
      return (
        <>
          <Path d="M4.5 8h3l1.5-2.5h6L16.5 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
          <Circle cx={12} cy={13.5} r={3.5} />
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
    case "calendar":
      return (
        <>
          <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} />
          <Path d="M3.5 10h17" />
          <Path d="M8 3v4M16 3v4" />
        </>
      );
    case "call":
      return (
        <Path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z" />
      );
    case "card":
      return (
        <>
          <Rect x={3} y={5.5} width={18} height={13} rx={2.5} />
          <Path d="M3 10h18" />
          <Path d="M7 14.5h3" />
        </>
      );
    case "cash":
      return (
        <>
          <Rect x={3} y={6.5} width={18} height={11} rx={2} />
          <Circle cx={12} cy={12} r={2.5} />
          <Path d="M6.5 12v.01M17.5 12v.01" />
        </>
      );
    case "document":
      return (
        <>
          <Path d="M7 3h7l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
          <Path d="M14 3v4h4" />
          <Path d="M9 12.5h6M9 16h6" />
        </>
      );
    case "image":
      return (
        <>
          <Rect x={3.5} y={4.5} width={17} height={15} rx={2.5} />
          <Circle cx={9} cy={10} r={1.5} />
          <Path d="M20.5 15.5l-4.5-4.5-8 8" />
        </>
      );
    case "info":
      return (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 11v5.5" />
          <Path d="M12 7.5v.01" />
        </>
      );
    case "lineChart":
      return (
        <>
          <Path d="M4 4v15a1 1 0 0 0 1 1h15" />
          <Path d="M7.5 15.5l4-4.5 3 2.5 4.5-6" />
        </>
      );
    case "mapPin":
      return (
        <>
          <Path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
          <Circle cx={12} cy={10} r={2.3} />
        </>
      );
    case "minus":
      return <Path d="M5.5 12h13" />;
    case "moreHorizontal":
      return (
        <>
          <Path d="M5.5 12v.01" />
          <Path d="M12 12v.01" />
          <Path d="M18.5 12v.01" />
        </>
      );
    case "pencil":
      return (
        <>
          <Path d="M4 20l1-4.5L16 4.5a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19 4 20z" />
          <Path d="M14.5 6l3.5 3.5" />
        </>
      );
    case "people":
      return (
        <>
          <Circle cx={9} cy={8.5} r={3.2} />
          <Path d="M3 19.5a6 6 0 0 1 12 0" />
          <Path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8" />
          <Path d="M17.5 14.2a6 6 0 0 1 3.5 5.3" />
        </>
      );
    case "person":
      return (
        <>
          <Circle cx={12} cy={8} r={3.6} />
          <Path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </>
      );
    case "plus":
      return <Path d="M12 5.5v13M5.5 12h13" />;
    case "repeat":
      return (
        <>
          <Path d="M4 11V9.5A2.5 2.5 0 0 1 6.5 7H19" />
          <Path d="M16 4l3 3-3 3" />
          <Path d="M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H5" />
          <Path d="M8 20l-3-3 3-3" />
        </>
      );
    case "trash":
      return (
        <>
          <Path d="M4.5 7h15" />
          <Path d="M9.5 7V4.5h5V7" />
          <Path d="M6.5 7l.8 12a1 1 0 0 0 1 1h7.4a1 1 0 0 0 1-1l.8-12" />
          <Path d="M10 11v5.5M14 11v5.5" />
        </>
      );
    case "bolt":
      return <Path d="M13 2.5L5 13.5h6l-1 8 8-11h-6l1-8z" />;
    case "copy":
      return (
        <>
          <Rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" />
          <Path d="M5.5 15.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5" />
        </>
      );
    case "message":
      return (
        <>
          <Path d="M4 5.5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-4.5 3.5v-3.5H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z" />
          <Path d="M8 10h8M8 13.5h5" />
        </>
      );
    case "receipt":
      return (
        <>
          <Path d="M6 3.5h12v17l-2.4-1.6-2.4 1.6-2.4-1.6-2.4 1.6L6 20.5v-17z" />
          <Path d="M9 8.5h6M9 12h6" />
        </>
      );
    case "refresh":
      return (
        <>
          <Path d="M20 12a8 8 0 1 1-2.6-5.9" />
          <Path d="M20 4.5v4.5h-4.5" />
        </>
      );
    case "share":
      return (
        <>
          <Path d="M12 15V4" />
          <Path d="M8 7.5L12 3.5l4 4" />
          <Path d="M5.5 12v6.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V12" />
        </>
      );
    case "ticket":
      return (
        <>
          <Path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5A1.5 1.5 0 0 1 18.5 18h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4V7.5z" />
          <Path d="M14 6v2.5M14 11v2M14 15.5V18" />
        </>
      );
    case "gear":
      return (
        <>
          <Circle cx={12} cy={12} r={3} />
          <Path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" />
        </>
      );
    case "signOut":
      return (
        <>
          <Path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" />
          <Path d="M15.5 8l4 4-4 4" />
          <Path d="M19.5 12H10" />
        </>
      );
    case "download":
      return (
        <>
          <Path d="M12 5v11" />
          <Path d="M7.5 11.5L12 16l4.5-4.5" />
          <Path d="M5 19.5h14" />
        </>
      );
    case "upload":
      return (
        <>
          <Path d="M12 16V5" />
          <Path d="M7.5 9.5L12 5l4.5 4.5" />
          <Path d="M5 19.5h14" />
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
  fillColor,
}: IconProps) {
  const theme = useTheme();
  const edgeLength = size ?? theme.sizes.icon;
  return (
    <Svg
      width={edgeLength}
      height={edgeLength}
      viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`}
      fill={fillColor ?? "none"}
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
