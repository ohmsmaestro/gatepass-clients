import { formatNaira, formatRelativeDay } from "@gatepass/core";
import {
  AppText,
  EmptyState,
  Icon,
  ListCard,
  ListRow,
  SectionHeading,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import { type RecentPayment, paymentIconName } from "../model/homeView";

interface RecentPaymentsProps {
  payments: readonly RecentPayment[];
  onSeeAllPress: () => void;
  onPaymentPress: (payment: RecentPayment) => void;
  /** "Hide balances on home": the amounts read "••••" until one is tapped. */
  areAmountsMasked?: boolean;
  onRevealPress?: () => void;
}

/**
 * "Recent payments" of Home (16): label, day with the
 * platform's detail line ("Yesterday · 98.4 kWh") and the amount as a debit.
 * Shown to the tenant only; empty: "No payments yet".
 */
export function RecentPayments({
  payments,
  onSeeAllPress,
  onPaymentPress,
  areAmountsMasked = false,
  onRevealPress,
}: RecentPaymentsProps) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <SectionHeading
        title={copy.home.payments.heading}
        rightSlot={
          <TextLink
            label={copy.home.payments.seeAll}
            variant="bodySmall"
            onPress={onSeeAllPress}
          />
        }
      />
      {payments.length === 0 ? (
        <EmptyState
          variant="inline"
          icon="receipt"
          title={copy.home.payments.empty}
        />
      ) : (
        <ListCard accessibilityLabel={copy.home.payments.listLabel}>
          {payments.map((payment) => {
            const wasReturned = payment.status !== "SUCCESSFUL";
            const amountText = wasReturned
              ? copy.home.payments.credit(formatNaira(payment.amountKobo))
              : copy.home.payments.debit(formatNaira(payment.amountKobo));
            const dayText = copy.home.payments.subtitle(
              formatRelativeDay(payment.at),
              payment.detail,
            );
            return (
              <ListRow
                // One payment can settle two charges under one reference.
                key={`${payment.reference}:${payment.label}:${payment.at}`}
                leading={
                  <View
                    style={[
                      styles.tile,
                      {
                        borderRadius: theme.radii.tile,
                        backgroundColor: theme.colors.surfaceAlternate,
                      },
                    ]}
                  >
                    <Icon
                      name={paymentIconName(payment)}
                      size={20}
                      color={theme.colors.textSecondary}
                    />
                  </View>
                }
                title={payment.label}
                subtitle={
                  payment.status === "REFUNDED"
                    ? `${dayText} · ${copy.home.payments.refunded}`
                    : payment.status === "REVERSED"
                      ? `${dayText} · ${copy.home.payments.reversed}`
                      : dayText
                }
                trailing={
                  areAmountsMasked ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={copy.home.rent.hiddenAmountLabel}
                      hitSlop={12}
                      onPress={onRevealPress}
                    >
                      <AppText weight="bold">
                        {copy.home.rent.hiddenAmount}
                      </AppText>
                    </Pressable>
                  ) : (
                    <AppText
                      style={{
                        fontFamily: theme.fonts.numeric.bold,
                        fontSize: theme.fontSizes.body,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {amountText}
                    </AppText>
                  )
                }
                onPress={() => onPaymentPress(payment)}
              />
            );
          })}
        </ListCard>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  tile: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
});
