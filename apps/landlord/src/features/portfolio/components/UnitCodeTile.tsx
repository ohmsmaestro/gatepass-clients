import { lineColors, statusColors } from "@gatepass/tokens";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@gatepass/mobile-ui";
import type { RentStatusKey } from "../model/rentStatus";

/** A rent state, `vacant` (dashed outline) or `plain` when the rent is not shown. */
export type UnitCodeTileTone = RentStatusKey | "vacant" | "plain";

interface UnitCodeTileProps {
  /** Short code from the platform: "F1", "H12". */
  code: string;
  tone: UnitCodeTileTone;
}

const TILE_EDGE = 40;

const TILE_COLORS: Record<
  Exclude<UnitCodeTileTone, "vacant">,
  { background: string; text: string }
> = {
  late: {
    background: statusColors.deny.background,
    text: statusColors.deny.text,
  },
  partPaid: {
    background: statusColors.check.background,
    text: statusColors.check.text,
  },
  due: {
    background: statusColors.neutral.background,
    text: statusColors.neutral.text,
  },
  paid: {
    background: statusColors.allow.background,
    text: statusColors.allow.text,
  },
  plain: {
    background: statusColors.neutral.background,
    text: statusColors.neutral.text,
  },
};

/** 40 pt rounded square with the unit's short code, coloured by rent status; dashed for a vacant unit. */
export function UnitCodeTile({ code, tone }: UnitCodeTileProps) {
  const theme = useTheme();
  const isVacant = tone === "vacant";
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.tile,
        { borderRadius: theme.radii.tile },
        isVacant
          ? {
              borderWidth: 1.5,
              borderStyle: "dashed",
              borderColor: lineColors.dashed,
            }
          : { backgroundColor: TILE_COLORS[tone].background },
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          color: isVacant ? theme.colors.textSecondary : TILE_COLORS[tone].text,
          fontFamily: theme.fonts.numeric.bold,
          fontSize: theme.fontSizes.label,
        }}
      >
        {code}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: TILE_EDGE,
    height: TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
});
