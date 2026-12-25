import { AppText, Avatar, Card, IconButton } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { initialsOf } from "../model/unitDetail";

interface UnitTenantCardProps {
  tenantName: string;
  /** "Palm Estate · 2-bed · since Dec 2024". */
  detail: string;
  onCallPress: () => void;
  onWhatsAppPress: () => void;
}

/** The tenant of a unit on 118: avatar, name, where and since when, call and WhatsApp. */
export function UnitTenantCard({
  tenantName,
  detail,
  onCallPress,
  onWhatsAppPress,
}: UnitTenantCardProps) {
  return (
    <View accessibilityLabel={copy.s118.tenantCard}>
      <Card>
        <View style={styles.row}>
          <Avatar
            initials={initialsOf(tenantName)}
            tone="tint"
            dimension="small"
          />
          <View style={styles.text}>
            <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
              {tenantName}
            </AppText>
            <AppText variant="label" tone="secondary" numberOfLines={2}>
              {detail}
            </AppText>
          </View>
          <IconButton
            icon="call"
            accessibilityLabel={copy.s118.callTenant}
            onPress={onCallPress}
          />
          <IconButton
            icon="chat"
            accessibilityLabel={copy.s118.whatsAppTenant}
            onPress={onWhatsAppPress}
          />
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
});
