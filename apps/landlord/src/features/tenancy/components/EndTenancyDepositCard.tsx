import { formatNaira, refundAfterDeductions } from "@gatepass/core";
import { AppText, Card, Icon, useTheme } from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { EndTenancyDeduction } from "../model/endTenancyForm";

interface EndTenancyDepositCardProps {
  depositKobo: number;
  deductions: readonly EndTenancyDeduction[];
  onAddPress: () => void;
  /** A deduction row was tapped: its label and amount open in the sheet. */
  onEditPress: (localId: string) => void;
  onRemovePress: (localId: string) => void;
  /** Shown in red under the rows, e.g. the platform refused the deductions. */
  error?: string;
  isDisabled?: boolean;
}

const TOTAL_RULE_WIDTH = 2;

/**
 * The deposit ledger of 124: what is held, each deduction in red with a
 * bin, "+ Add deduction" and the refund, recalculated as rows change and
 * never below zero. A deduction row opens in the sheet to be changed. With
 * no deposit there is nothing to deduct from.
 */
export function EndTenancyDepositCard({
  depositKobo,
  deductions,
  onAddPress,
  onEditPress,
  onRemovePress,
  error,
  isDisabled = false,
}: EndTenancyDepositCardProps) {
  const theme = useTheme();
  if (!(depositKobo > 0)) {
    return (
      <Card>
        <AppText variant="bodySmall" tone="secondary">
          {copy.s124.noDepositHeld}
        </AppText>
      </Card>
    );
  }
  const refundKobo = refundAfterDeductions(
    depositKobo,
    deductions.map((deduction) => deduction.amountKobo),
  );
  const numericStyle = {
    fontFamily: theme.fonts.numeric.semiBold,
    fontVariant: ["tabular-nums" as const],
  };
  const hairline = {
    borderTopWidth: 1,
    borderTopColor: theme.colors.hairline,
  };
  return (
    <Card isPadded={false}>
      <View
        accessible
        accessibilityLabel={`${copy.s124.depositHeld}: ${formatNaira(depositKobo)}`}
        style={styles.row}
      >
        <AppText variant="bodySmall" tone="secondary" style={styles.label}>
          {copy.s124.depositHeld}
        </AppText>
        <AppText variant="bodySmall" weight="semiBold" style={numericStyle}>
          {formatNaira(depositKobo)}
        </AppText>
      </View>
      {deductions.map((deduction) => {
        const amountText = formatNaira(-deduction.amountKobo);
        return (
          <View key={deduction.localId} style={[styles.row, hairline]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${deduction.label}: ${amountText}`}
              accessibilityHint={copy.s124.editDeductionHint}
              disabled={isDisabled}
              onPress={() => onEditPress(deduction.localId)}
              style={({ pressed }) => [
                styles.deduction,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <AppText variant="bodySmall" style={styles.label}>
                {deduction.label}
              </AppText>
              <AppText
                variant="bodySmall"
                weight="semiBold"
                tone="deny"
                style={numericStyle}
              >
                {amountText}
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.s124.removeDeduction(deduction.label)}
              disabled={isDisabled}
              hitSlop={12}
              onPress={() => onRemovePress(deduction.localId)}
            >
              <Icon
                name="trash"
                size={theme.sizes.iconSmall}
                color={theme.colors.status.deny.solid}
              />
            </Pressable>
          </View>
        );
      })}
      {refundKobo > 0 ? (
        <Pressable
          accessibilityRole="button"
          disabled={isDisabled}
          onPress={onAddPress}
          style={({ pressed }) => [
            styles.row,
            hairline,
            { minHeight: theme.sizes.touchTarget, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <AppText variant="bodySmall" weight="bold" tone="accent">
            {copy.s124.addDeduction}
          </AppText>
        </Pressable>
      ) : null}
      {error ? (
        <View style={[styles.row, hairline]}>
          <AppText
            variant="label"
            weight="medium"
            tone="deny"
            accessibilityRole="alert"
            style={styles.label}
          >
            {error}
          </AppText>
        </View>
      ) : null}
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${copy.s124.refundToTenant}: ${formatNaira(refundKobo)}`}
        style={[
          styles.row,
          {
            borderTopWidth: TOTAL_RULE_WIDTH,
            borderTopColor: theme.colors.textPrimary,
          },
        ]}
      >
        <AppText weight="bold" style={styles.label}>
          {copy.s124.refundToTenant}
        </AppText>
        <AppText
          variant="bodyLarge"
          style={{
            fontFamily: theme.fonts.numeric.bold,
            fontVariant: ["tabular-nums"],
          }}
        >
          {formatNaira(refundKobo)}
        </AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  deduction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    // The row's own padding is small; the tap area is the row's height.
    marginVertical: -14,
    paddingVertical: 14,
  },
  label: { flex: 1 },
});
