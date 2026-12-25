import { formatNaira } from "@gatepass/core";
import {
  AppText,
  Avatar,
  Card,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { TenancySummary } from "../model/recordPaymentForm";

interface RecordPaymentTenantRowProps {
  /** The chosen tenancy; `null` before one is chosen. */
  tenancy: TenancySummary | null;
  isDisabled?: boolean;
  onChangePress: () => void;
}

/**
 * The tenant row of 130: avatar, "Ngozi Eze · Flat 1", "Owes ₦900,000" and
 * the link "Change"; before a tenant is chosen, "Choose a tenant".
 */
export function RecordPaymentTenantRow({
  tenancy,
  isDisabled = false,
  onChangePress,
}: RecordPaymentTenantRowProps) {
  const theme = useTheme();
  const title = tenancy
    ? copy.s130.tenantAndUnit(tenancy.tenantName, tenancy.unitLabel)
    : copy.s130.chooseTenant;
  const detail = tenancy
    ? copy.s130.owes(formatNaira(tenancy.owingKobo))
    : copy.s130.chooseTenantDetail;
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${detail}. ${copy.s130.change}`}
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={onChangePress}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
      >
        {tenancy ? (
          <Avatar
            initials={initialsOf(tenancy.tenantName)}
            dimension="compact"
          />
        ) : null}
        <View style={styles.text}>
          <AppText variant="body" weight="semiBold" numberOfLines={1}>
            {title}
          </AppText>
          <AppText variant="meta" tone="secondary" numberOfLines={1}>
            {detail}
          </AppText>
        </View>
        <AppText
          variant="bodySmall"
          weight="bold"
          style={{ color: theme.colors.accent }}
        >
          {copy.s130.change}
        </AppText>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
});
