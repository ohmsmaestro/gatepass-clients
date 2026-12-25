import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

interface BrandRowProps {
  /** "Gatepass Guard", from the copy file. */
  wordmark: string;
  /** "Palm Estate · Gate 1 phone" on the sign-in screen. */
  subLine?: string;
  /** A pill at the right edge, e.g. the sync status. */
  trailing?: ReactNode;
}

const BRAND_TILE_EDGE = 40;

/** Green rounded-square gate icon beside the product name (67, 70). */
export function BrandRow({ wordmark, subLine, trailing }: BrandRowProps) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={subLine ? `${wordmark}. ${subLine}` : wordmark}
        style={styles.identity}
      >
        <View
          style={[
            styles.tile,
            {
              borderRadius: theme.radii.tile,
              backgroundColor: guardDarkColors.brand.green,
            },
          ]}
        >
          <Icon
            name="gate"
            size={22}
            color={guardDarkColors.text.onBrand}
            strokeWidth={2.2}
          />
        </View>
        <View style={styles.text}>
          <AppText variant="bodyLarge" weight="bold">
            {wordmark}
          </AppText>
          {subLine ? (
            <AppText variant="label" weight="medium" tone="secondary">
              {subLine}
            </AppText>
          ) : null}
        </View>
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  identity: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  tile: {
    width: BRAND_TILE_EDGE,
    height: BRAND_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1 },
});
