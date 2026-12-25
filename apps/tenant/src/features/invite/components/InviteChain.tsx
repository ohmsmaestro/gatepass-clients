import { AppText, Card, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

const CHAIN_ROWS = [
  {
    title: copy.joinInvite.chainEstate,
    detail: copy.joinInvite.chainEstateDetail,
  },
  {
    title: copy.joinInvite.chainLandlord,
    detail: copy.joinInvite.chainLandlordDetail,
  },
  {
    title: copy.joinInvite.chainTenant,
    detail: copy.joinInvite.chainTenantDetail,
  },
] as const;

const NODE_DIAMETER = 12;

/** "How joining works": Estate → Landlord → Tenant, joined by connector lines. */
export function InviteChain() {
  const theme = useTheme();
  return (
    <Card>
      {CHAIN_ROWS.map((chainRow, rowPosition) => {
        const isLastRow = rowPosition === CHAIN_ROWS.length - 1;
        return (
          <View key={chainRow.title} style={styles.row}>
            <View style={styles.rail}>
              <View
                style={[styles.node, { backgroundColor: theme.colors.accent }]}
              />
              {isLastRow ? null : (
                <View
                  style={[
                    styles.connector,
                    { backgroundColor: theme.colors.border },
                  ]}
                />
              )}
            </View>
            <View style={[styles.text, isLastRow ? null : styles.textGap]}>
              <AppText variant="bodySmall" weight="bold">
                {chainRow.title}
              </AppText>
              <AppText variant="label" weight="regular" tone="secondary">
                {chainRow.detail}
              </AppText>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  rail: { alignItems: "center", width: NODE_DIAMETER, paddingTop: 4 },
  node: {
    width: NODE_DIAMETER,
    height: NODE_DIAMETER,
    borderRadius: NODE_DIAMETER / 2,
  },
  connector: { flex: 1, width: 2, marginTop: 4 },
  text: { flex: 1, gap: 2 },
  textGap: { paddingBottom: 16 },
});
