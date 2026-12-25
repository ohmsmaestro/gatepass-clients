import { coreColors, onDarkColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { type KeyValueRow, KeyValueRows } from "./KeyValueCard";
import { MoneyText } from "./MoneyText";

interface ReceiptCardHeader {
  /** Logo mark or icon before the eyebrow. */
  mark?: ReactNode;
  /** "Gatepass receipt". */
  eyebrow: string;
  /** What was paid: "Rent · 2026". */
  title: string;
  /** Integer kobo. */
  amountKobo: number;
  /** The status pill: lime "Paid", "Refunded". */
  pill?: ReactNode;
}

interface ReceiptCardProps {
  /** Read by screen readers as the name of the card: "Receipt". */
  accessibilityLabel: string;
  /** Night-green band at the top (tenant 41). */
  header?: ReceiptCardHeader;
  /** Content above the rows, cut off by a tear line: reference and QR (tenant 38). */
  lead?: ReactNode;
  rows: readonly KeyValueRow[];
  /** Content under the rows: the verification QR with its note, or a strip. */
  footer?: ReactNode;
  /** Draws the dashed tear line between the rows and the footer. */
  hasFooterTearLine?: boolean;
}

/**
 * A receipt: optional dark header with the amount, label / value rows and
 * a footer, with the dashed "tear line" of a paper receipt between its
 * parts. Always drawn white, also on the green result screen.
 */
export function ReceiptCard(receiptCardProps: ReceiptCardProps) {
  return (
    <ThemeProvider scheme="light">
      <ReceiptCardFrame {...receiptCardProps} />
    </ThemeProvider>
  );
}

function ReceiptCardFrame({
  accessibilityLabel,
  header,
  lead,
  rows,
  footer,
  hasFooterTearLine = false,
}: ReceiptCardProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        {
          borderRadius: theme.radii.card,
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      {header ? (
        <View
          style={[styles.header, { backgroundColor: coreColors.nightGreen }]}
        >
          <View style={styles.eyebrowRow}>
            {header.mark}
            <Text
              style={{
                color: onDarkColors.text,
                fontFamily: theme.fonts.interface.semiBold,
                fontSize: theme.fontSizes.meta,
              }}
            >
              {header.eyebrow}
            </Text>
          </View>
          <Text
            style={{
              color: onDarkColors.textStrong,
              fontFamily: theme.fonts.interface.medium,
              fontSize: theme.fontSizes.bodySmall,
            }}
          >
            {header.title}
          </Text>
          <View style={styles.amountRow}>
            <MoneyText
              amountKobo={header.amountKobo}
              dimension="large"
              style={{ color: coreColors.white }}
            />
            {header.pill}
          </View>
        </View>
      ) : null}
      {lead ? (
        <>
          <View style={styles.section}>{lead}</View>
          <TearLine />
        </>
      ) : null}
      <View style={styles.rows}>
        <KeyValueRows rows={rows} />
      </View>
      {footer ? (
        <>
          {hasFooterTearLine ? <TearLine /> : null}
          <View style={styles.section}>{footer}</View>
        </>
      ) : null}
    </View>
  );
}

/** The dashed line where a paper receipt would tear. */
function TearLine() {
  const theme = useTheme();
  return (
    <View
      style={[styles.tearLine, { borderColor: theme.colors.border }]}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: "hidden" },
  header: { padding: 18, gap: 6 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  section: { paddingHorizontal: 16, paddingVertical: 14 },
  rows: { paddingHorizontal: 16, paddingVertical: 2 },
  tearLine: {
    marginHorizontal: 16,
    borderTopWidth: 1,
    borderStyle: "dashed",
  },
});
