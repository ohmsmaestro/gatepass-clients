import { Icon, type IconName, useTheme } from "@gatepass/mobile-ui";
import { type StatusTone, statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";

interface IconTileProps {
  icon: IconName;
  /** `allow` green (default), `check` amber, `deny` red, `neutral` grey. */
  tone?: StatusTone;
}

const TILE_EDGE = 40;

/** The 40 pt tinted icon tile at the left of a list row (133, 135). */
export function IconTile({ icon, tone = "allow" }: IconTileProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.tile,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: statusColors[tone].tint,
        },
      ]}
    >
      <Icon
        name={icon}
        size={theme.sizes.icon - 4}
        color={
          tone === "allow"
            ? theme.colors.accent
            : theme.colors.status[tone].text
        }
      />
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
