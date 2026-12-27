import type { Schema } from "@gatepass/api-client";
import { formatDate, todayDayKey } from "@gatepass/core";
import {
  AppText,
  Card,
  EmptyState,
  ListCard,
  ListRow,
  MoneyText,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { sortedPayments } from "../model/unitDetail";

type UnitPayment = Schema<"LandlordUnitPayment">;

interface PaymentPresentation {
  line: string;
  status: string;
  tone: "deny" | "check" | "secondary";
}

function presentPayment(
  payment: UnitPayment,
  todayKey: string = todayDayKey(),
): PaymentPresentation {
  if (payment.status === "OPEN" || payment.status === "PART_PAID") {
    // A charge whose day has not come is not owed yet: grey "Not due yet",
    // as on the ledger; the red "Owing" starts the day after.
    const isNotYetDue = payment.status === "OPEN" && payment.dueOn > todayKey;
    return {
      line: copy.s118.paymentDue(formatDate(payment.dueOn)),
      status: isNotYetDue
        ? copy.s118.statusNotYetDue
        : payment.status === "OPEN"
          ? copy.s118.statusOwing
          : copy.s118.statusPartPaid,
      tone: isNotYetDue
        ? "secondary"
        : payment.status === "OPEN"
          ? "deny"
          : "check",
    };
  }
  if (payment.status === "CANCELLED") {
    return {
      line: copy.s118.paymentDue(formatDate(payment.dueOn)),
      status: copy.s118.statusCancelled,
      tone: "secondary",
    };
  }
  // Money recorded outside the app carries the record's id.
  const isRecordedOffApp = payment.offAppPaymentId !== undefined;
  const paidDate = formatDate(payment.paidAt ?? payment.dueOn);
  const methodText = isRecordedOffApp
    ? copy.s118.recordedByYou
    : payment.method
      ? copy.s118.method[payment.method]
      : null;
  return {
    line:
      methodText === null
        ? paidDate
        : copy.s118.paymentLine(paidDate, methodText),
    status: isRecordedOffApp
      ? copy.s118.statusCashConfirmed
      : copy.s118.statusSuccessful,
    tone: "secondary",
  };
}

interface PaymentHistoryCardProps {
  payments: readonly UnitPayment[];
  /** Opens the receipt of a settled payment by its reference. */
  onReceiptPress: (reference: string) => void;
}

/**
 * "Payment history" of a unit: unpaid charges first, then the newest. A
 * row with a receipt opens it; with nothing to list, "No payments yet."
 */
export function PaymentHistoryCard({
  payments,
  onReceiptPress,
}: PaymentHistoryCardProps) {
  const theme = useTheme();
  if (payments.length === 0) {
    return (
      <Card isPadded={false}>
        <EmptyState variant="inline" title={copy.s118.noPayments} />
      </Card>
    );
  }
  return (
    <ListCard accessibilityLabel={copy.s118.paymentHistory}>
      {sortedPayments(payments).map((payment) => {
        const presentation = presentPayment(payment);
        const isOwing = presentation.tone === "deny";
        // Nothing was paid on a charge that is not due yet or was
        // cancelled: its dot is grey, not the green of money received.
        const isUnpaidAndQuiet =
          payment.status === "CANCELLED" ||
          (payment.status === "OPEN" && !isOwing);
        const reference =
          payment.status === "PAID" ? payment.reference : undefined;
        return (
          <ListRow
            key={payment.id}
            leading={
              <View
                style={[
                  styles.dot,
                  {
                    borderRadius: theme.radii.pill,
                    backgroundColor: isOwing
                      ? theme.colors.status.deny.solid
                      : presentation.tone === "check"
                        ? theme.colors.status.check.solid
                        : isUnpaidAndQuiet
                          ? theme.colors.textSecondary
                          : theme.colors.status.allow.solid,
                  },
                ]}
              />
            }
            title={payment.label}
            subtitle={presentation.line}
            trailing={
              <>
                <MoneyText
                  amountKobo={payment.amountKobo}
                  dimension="small"
                  style={
                    isOwing
                      ? { color: theme.colors.status.deny.text }
                      : undefined
                  }
                />
                <AppText variant="meta" tone={presentation.tone}>
                  {presentation.status}
                </AppText>
              </>
            }
            onPress={reference ? () => onReceiptPress(reference) : undefined}
          />
        );
      })}
    </ListCard>
  );
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8 },
});
