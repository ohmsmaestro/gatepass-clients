import type { Schema } from "@gatepass/api-client";
import { formatDate, formatNaira } from "@gatepass/core";
import { AppText, Button, Card, Icon, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

interface TenancyEndingCardProps {
  /** The ending, or `undefined` for a role that cannot open the tenancy. */
  ending: Schema<"LandlordTenancyEnd"> | undefined;
  tenantFirstName: string;
  /** Leave out once the tenant has moved out, or for a role that may not manage tenancies. */
  onWithdrawPress?: () => void;
}

function deductionsLine(
  ending: Schema<"LandlordTenancyEnd">,
  tenantFirstName: string,
): string {
  const refund = formatNaira(ending.refundKobo);
  switch (ending.deductionsStatus) {
    case "AWAITING_TENANT":
      return copy.s118.deductionsWaiting(tenantFirstName);
    case "AGREED":
      return copy.s118.deductionsAgreed(refund);
    case "DISPUTED":
      return copy.s118.deductionsDisputed;
    case "NONE":
      return copy.s118.refundAfterMoveOut(refund);
  }
}

/**
 * Shown on 118 while a tenancy is ending: "Moving out 5 Jan 2027", where
 * the deductions stand, the refund once paid, and "Withdraw" before the
 * move-out day.
 */
export function TenancyEndingCard({
  ending,
  tenantFirstName,
  onWithdrawPress,
}: TenancyEndingCardProps) {
  const theme = useTheme();
  return (
    <Card
      style={{
        backgroundColor: theme.colors.status.check.background,
        borderColor: theme.colors.status.check.border,
      }}
    >
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Icon
            name="calendar"
            size={theme.sizes.iconSmall}
            color={theme.colors.status.check.text}
          />
          <AppText variant="body" weight="bold" style={styles.title}>
            {ending
              ? copy.s118.movingOut(formatDate(ending.moveOutOn))
              : copy.s118.tenancyEnding}
          </AppText>
        </View>
        {ending ? (
          <AppText variant="bodySmall" tone="label">
            {deductionsLine(ending, tenantFirstName)}
          </AppText>
        ) : null}
        {ending?.refundStatus === "PAID" ? (
          <AppText variant="bodySmall" tone="allow" weight="semiBold">
            {copy.s118.refundPaid}
          </AppText>
        ) : null}
        {onWithdrawPress ? (
          <>
            <Button
              label={copy.s118.withdraw}
              variant="secondary"
              dimension="small"
              isBlock={false}
              onPress={onWithdrawPress}
            />
            <AppText variant="meta" tone="secondary">
              {copy.s118.changeDeductionsHint}
            </AppText>
          </>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1 },
});
