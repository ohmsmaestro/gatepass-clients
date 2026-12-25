import { Icon, useTheme } from "@gatepass/mobile-ui";
import { accentColors, statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { LedgerEntryIconKind } from "../model/ledgerList";

interface LedgerEntryIconProps {
  kind: LedgerEntryIconKind;
}

const TILE_EDGE = 40;
const ICON_GRID = 24;

const TILE_COLORS: Record<
  LedgerEntryIconKind,
  { background: string; icon: string }
> = {
  moneyIn: {
    background: statusColors.allow.background,
    icon: statusColors.allow.solid,
  },
  cash: {
    background: statusColors.check.background,
    icon: statusColors.check.solid,
  },
  house: {
    background: accentColors.blue.background,
    icon: accentColors.blue.text,
  },
  moneyOut: {
    background: statusColors.neutral.background,
    icon: statusColors.neutral.solid,
  },
};

/**
 * The 40 pt tile at the left of a ledger row: green up-arrow for money in,
 * amber cash for an off-app record, blue house for a service charge, grey
 * down-arrow for money out. Decorative: the row's words say the same.
 */
export function LedgerEntryIcon({ kind }: LedgerEntryIconProps) {
  const theme = useTheme();
  const tileColors = TILE_COLORS[kind];
  const iconSize = theme.sizes.icon - 4;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.tile,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: tileColors.background,
        },
      ]}
    >
      {kind === "cash" ? (
        <Icon name="cash" size={iconSize} color={tileColors.icon} />
      ) : kind === "house" ? (
        <Icon name="home" size={iconSize} color={tileColors.icon} />
      ) : (
        // The kit's icon set has no arrows: drawn here on the same grid.
        <Svg
          width={iconSize}
          height={iconSize}
          viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`}
          fill="none"
          stroke={tileColors.icon}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {kind === "moneyIn" ? (
            <>
              <Path d="M12 19V5" />
              <Path d="M6 11l6-6 6 6" />
            </>
          ) : (
            <>
              <Path d="M12 5v14" />
              <Path d="M6 13l6 6 6-6" />
            </>
          )}
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: TILE_EDGE,
    height: TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
