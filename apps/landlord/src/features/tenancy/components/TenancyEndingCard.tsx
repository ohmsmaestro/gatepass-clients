import type { Schema } from "@gatepass/api-client";
import { formatDate, formatNaira } from "@gatepass/core";
import { AppText, Button, Card, Icon, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { OfflineWriteNotice } from "../../../shared/states/OfflineWriteNotice";
import { refundPaidAt } from "../../../shared/api/pendingContractFields";

interface TenancyEndingCardProps {
  /** The ending, or `undefined` for a role that cannot open the tenancy. */
  ending: Schema<"LandlordTenancyEnd"> | undefined;
  tenantFirstName: string;
  /** Leave out once the tenant has moved out, or for a role that may not manage tenancies. */
  onWithdrawPress?: () => void;
  /**
   * Leave out when the deductions can no longer be revised (agreed, or none
   * were made) or the role may not manage tenancies.
   */
  onEditDeductionsPress?: () => void;
  /** The phone is offline: the write buttons are off. */
  isOffline?: boolean;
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
 * the deductions stand, the refund once it is pending or paid, "Edit
 * deductions" while the tenant has not agreed, and "Withdraw" before the
 * move-out day. "Refund paid {date}" once the tenancy end carries the day
 * the refund was paid; "Refund paid" alone until the contract has it.
 */
export function TenancyEndingCard({
  ending,
  tenantFirstName,
  onWithdrawPress,
  onEditDeductionsPress,
  isOffline = false,
}: TenancyEndingCardProps) {
  const theme = useTheme();
  const paidAt = refundPaidAt(ending);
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
            {/* Adopt when contract field lands (LND-172): "Refund paid
                {date}"; without the date, "Refund paid" alone. */}
            {paidAt === null
              ? copy.s118.refundPaid
              : copy.s118.refundPaidOn(formatDate(paidAt))}
          </AppText>
        ) : null}
        {ending?.refundStatus === "PENDING_FUNDS" ? (
          <AppText variant="bodySmall" tone="check" weight="semiBold">
            {copy.s118.refundPending}
          </AppText>
        ) : null}
        {onWithdrawPress || onEditDeductionsPress ? (
          <>
            <View style={styles.actions}>
              {onEditDeductionsPress ? (
                <Button
                  label={copy.s118.editDeductions}
                  variant="secondary"
                  dimension="small"
                  isBlock={false}
                  disabled={isOffline}
                  onPress={onEditDeductionsPress}
                />
              ) : null}
              {onWithdrawPress ? (
                <Button
                  label={copy.s118.withdraw}
                  variant="secondary"
                  dimension="small"
                  isBlock={false}
                  disabled={isOffline}
                  onPress={onWithdrawPress}
                />
              ) : null}
            </View>
            <OfflineWriteNotice />
            {onWithdrawPress && ending?.deductionsStatus === "NONE" ? (
              // No deductions were made: the platform revises existing
              // deductions only, so adding one means ending again.
              <AppText variant="meta" tone="secondary">
                {copy.s118.changeDeductionsHint}
              </AppText>
            ) : null}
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
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
