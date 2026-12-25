import { useTheme } from "@gatepass/mobile-ui";
import type { ReactNode } from "react";
import Svg, { Circle, Path } from "react-native-svg";

/** Line icons the guard artboards use that the shared icon set does not have. */
export type GuardIconName =
  "backspace"
  | "building"
  | "call"
  | "people"
  | "person"
  | "search"
  | "shield"
  | "torch"
  | "truck";

interface GuardIconProps {
  name: GuardIconName;
  /** Edge length in points; drawn on the shared 24-unit grid. */
  size?: number;
  color?: string;
}

const ICON_GRID = 24;

function iconShapes(name: GuardIconName): ReactNode {
  switch (name) {
    case "backspace":
      return (
        <>
          <Path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7 6-7z" />
          <Path d="M12 9.5l5 5M17 9.5l-5 5" />
        </>
      );
    case "building":
      return (
        <>
          <Path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16" />
          <Path d="M15 10h4a1 1 0 0 1 1 1v10" />
          <Path d="M3 21h18" />
          <Path d="M8 8h3M8 12h3M8 16h3" />
        </>
      );
    case "call":
      return (
        <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
      );
    case "people":
      return (
        <>
          <Circle cx={9} cy={8} r={3.5} />
          <Path d="M2 20a7 7 0 0 1 14 0" />
          <Path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" />
          <Path d="M18 14.2a7 7 0 0 1 4 5.8" />
        </>
      );
    case "person":
      return (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M4 21a8 8 0 0 1 16 0" />
        </>
      );
    case "search":
      return (
        <>
          <Circle cx={11} cy={11} r={7} />
          <Path d="M20 20l-3.5-3.5" />
        </>
      );
    case "shield":
      return <Path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z" />;
    case "torch":
      return (
        <>
          <Path d="M8 3h8v4l-2 3v10a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V10L8 7V3z" />
          <Path d="M8 7h8" />
          <Path d="M12 13v2" />
        </>
      );
    case "truck":
      return (
        <>
          <Path d="M2 6h11v10H2z" />
          <Path d="M13 9h4l4 4v3h-8" />
          <Circle cx={6.5} cy={17.5} r={2} />
          <Circle cx={17} cy={17.5} r={2} />
        </>
      );
  }
}

/** Decorative: the control that holds the icon carries the label. */
export function GuardIcon({ name, size, color }: GuardIconProps) {
  const theme = useTheme();
  const edgeLength = size ?? theme.sizes.icon;
  return (
    <Svg
      width={edgeLength}
      height={edgeLength}
      viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`}
      fill="none"
      stroke={color ?? theme.colors.textPrimary}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {iconShapes(name)}
    </Svg>
  );
}
