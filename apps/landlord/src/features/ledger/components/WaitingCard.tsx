import {
  firstNameOf,
  formatDayAndMonth,
  formatNaira,
  formatRelativeDayAndTime,
} from "@gatepass/core";
import {
  AppText,
  Card,
  Icon,
  MoneyText,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import type { StatusTone } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { WaitingRecord } from "../model/recordPaymentForm";

interface WaitingCardProps {
  record: WaitingRecord;
  /** Just sent from the form: "Just now" beside the pill. */
  isJustSent: boolean;
  /**
   * What the tenant will still owe once they confirm; `null` when it is
   * not known (the card was opened later from the ledger).
   */
  balanceAfterKobo: number | null;
}

const STATUS_TONES: Record<WaitingRecord["status"], StatusTone> = {
  AWAITING_TENANT: "check",
  CONFIRMED: "allow",
  DISPUTED: "deny",
  CORRECTED: "allow",
  WITHDRAWN: "neutral",
};

/**
 * The waiting state of 130: the pill "Waiting for Ngozi", the amount,
 * "Cash · 14 Dec · Flat 1" and, while the tenant has not answered, what
 * happens when they confirm or dispute.
 */
export function WaitingCard({
  record,
  isJustSent,
  balanceAfterKobo,
}: WaitingCardProps) {
  const theme = useTheme();
  const firstName = firstNameOf(record.tenantName) || copy.s130.tenantFallback;
  const isAwaiting = record.status === "AWAITING_TENANT";
  const pillLabel =
    record.status === "AWAITING_TENANT"
      ? copy.s130.waitingFor(firstName)
      : copy.s130.statuses[record.status];
  return (
    <View style={styles.block}>
      <Card>
        <View style={styles.card}>
          <View style={styles.heading}>
            <StatusPill tone={STATUS_TONES[record.status]} label={pillLabel} />
            {isJustSent ? (
              <AppText variant="meta" tone="secondary">
                {copy.s130.justNow}
              </AppText>
            ) : record.recordedAt ? (
              // Opened later from the ledger: when it was recorded.
              <AppText variant="meta" tone="secondary">
                {formatRelativeDayAndTime(record.recordedAt)}
              </AppText>
            ) : null}
          </View>
          <MoneyText
            amountKobo={record.amountKobo}
            dimension="hero"
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{ fontFamily: theme.fonts.numeric.bold }}
          />
          <AppText variant="bodySmall" tone="secondary">
            {copy.s130.waitingLine(
              copy.s130.methods[record.method],
              formatDayAndMonth(record.receivedOn),
              record.unitLabel,
            )}
          </AppText>
        </View>
      </Card>
      {isAwaiting ? (
        <>
          <View style={styles.explanation}>
            <Icon
              name="check"
              size={theme.sizes.iconSmall}
              color={theme.colors.status.allow.solid}
            />
            <AppText variant="bodySmall" tone="secondary" style={styles.words}>
              {copy.s130.whenConfirmedBefore(firstName)}
              <AppText variant="bodySmall" weight="bold">
                {copy.s130.whenConfirmedStatus}
              </AppText>
              {balanceAfterKobo === null
                ? copy.s130.whenConfirmedAfterNoBalance
                : copy.s130.whenConfirmedAfter(formatNaira(balanceAfterKobo))}
            </AppText>
          </View>
          <View style={styles.explanation}>
            <Icon
              name="warning"
              size={theme.sizes.iconSmall}
              color={theme.colors.status.check.solid}
            />
            <AppText variant="bodySmall" tone="secondary" style={styles.words}>
              {copy.s130.ifDisputed}
            </AppText>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 16 },
  card: { gap: 6 },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  explanation: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  words: { flex: 1 },
});
