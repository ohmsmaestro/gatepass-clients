import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { MoneyText } from "./MoneyText";
import { StatusPill, type StatusPillTone } from "./StatusPill";

/** One label / value row under the dark top of a receipt card. */
export interface PaymentReceiptRow {
  label: string;
  value: string;
  /** Draws the value in Space Grotesk: references and money. */
  isNumeric?: boolean;
  /** Long-press copies the value, e.g. the payment reference. */
  isSelectable?: boolean;
  /**
   * Called on a long press of the row, e.g. to copy the reference and say
   * so. Given, the row is a button and the value is not selectable text.
   */
  onLongPress?: () => void;
  /** Said to screen readers with `onLongPress`: "Long press to copy". */
  longPressHint?: string;
}

interface PaymentReceiptCardProps {
  /** What was paid for: "Rent · 2027 · Flat 2". */
  label: string;
  /** Settlement state: "✓ Settled" in lime, "Settles 16 Dec" in amber. */
  pill: { label: string; tone: StatusPillTone };
  amountKobo: number;
  /** "From Ifeoma Nwosu". */
  payerLine: string;
  rows: readonly PaymentReceiptRow[];
}

/**
 * The receipt of one payment received (landlord 129): a night-green top
 * with what was paid, its state, the amount and the payer, over white
 * label / value rows. The tenant's own receipts (38, 41) are `ReceiptCard`.
 */
export function PaymentReceiptCard({
  label,
  pill,
  amountKobo,
  payerLine,
  rows,
}: PaymentReceiptCardProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: theme.radii.card,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <ThemeProvider scheme="brand">
        <PaymentReceiptTop
          label={label}
          pill={pill}
          amountKobo={amountKobo}
          payerLine={payerLine}
        />
      </ThemeProvider>
      <View style={{ paddingHorizontal: theme.spacing.cardPadding }}>
        {rows.map((row, rowPosition) => (
          <Pressable
            key={row.label}
            isFocusRingInset
            accessible
            accessibilityRole={row.onLongPress ? "button" : undefined}
            accessibilityLabel={`${row.label}: ${row.value}`}
            accessibilityHint={row.onLongPress ? row.longPressHint : undefined}
            accessibilityActions={
              row.onLongPress ? [{ name: "longpress" }] : undefined
            }
            onAccessibilityAction={
              row.onLongPress
                ? (actionEvent) => {
                    if (actionEvent.nativeEvent.actionName === "longpress") {
                      row.onLongPress?.();
                    }
                  }
                : undefined
            }
            disabled={!row.onLongPress}
            onLongPress={row.onLongPress}
            style={[
              styles.row,
              rowPosition > 0
                ? { borderTopWidth: 1, borderTopColor: theme.colors.hairline }
                : null,
            ]}
          >
            <AppText variant="bodySmall" tone="secondary">
              {row.label}
            </AppText>
            <AppText
              variant="bodySmall"
              weight="semiBold"
              align="right"
              selectable={row.isSelectable && !row.onLongPress}
              style={[
                styles.value,
                row.isNumeric
                  ? {
                      fontFamily: theme.fonts.numeric.semiBold,
                      fontVariant: ["tabular-nums"],
                    }
                  : null,
              ]}
            >
              {row.value}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

type PaymentReceiptTopProps = Omit<PaymentReceiptCardProps, "rows">;

/** Drawn in the `brand` scheme, so its text is light on night green. */
function PaymentReceiptTop({
  label,
  pill,
  amountKobo,
  payerLine,
}: PaymentReceiptTopProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.top,
        {
          padding: theme.spacing.extraLarge,
          backgroundColor: theme.colors.background,
        },
      ]}
    >
      <View style={styles.heading}>
        <AppText
          variant="label"
          weight="medium"
          tone="secondary"
          style={styles.label}
        >
          {label}
        </AppText>
        <StatusPill tone={pill.tone} label={pill.label} />
      </View>
      <MoneyText
        amountKobo={amountKobo}
        dimension="hero"
        adjustsFontSizeToFit
        numberOfLines={1}
        style={{ fontFamily: theme.fonts.numeric.bold }}
      />
      <AppText variant="bodySmall" tone="secondary">
        {payerLine}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: "hidden" },
  top: { gap: 6 },
  heading: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { flex: 1 },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 13,
  },
  value: { flex: 1 },
});
