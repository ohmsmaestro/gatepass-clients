import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { type LedgerEntry, presentLedgerEntry } from "../model/ledgerList";
import { LedgerEntryIcon } from "./LedgerEntryIcon";

interface LedgerEntryRowProps {
  entry: LedgerEntry;
  /** The signed-in person's full name, for "recorded by you". */
  viewerName: string;
  /** First and last rows round the corners of the month's card. */
  isFirstInMonth: boolean;
  isLastInMonth: boolean;
  onPress: (entry: LedgerEntry) => void;
}

/**
 * One entry of the ledger: kind tile, "Rent · Flat 2", "Ifeoma Nwosu ·
 * transfer · 15 Dec", the signed amount and the status under it. The rows
 * of a month draw one white card between them, so the list stays flat for
 * the virtualised list.
 */
export const LedgerEntryRow = memo(function LedgerEntryRow({
  entry,
  viewerName,
  isFirstInMonth,
  isLastInMonth,
  onPress,
}: LedgerEntryRowProps) {
  const theme = useTheme();
  const presentation = presentLedgerEntry(entry, viewerName);
  const statusColor = {
    allow: theme.colors.status.allow.text,
    check: theme.colors.status.check.text,
    deny: theme.colors.status.deny.text,
    secondary: theme.colors.textSecondary,
  }[
    presentation.statusTone === "allow" ||
    presentation.statusTone === "check" ||
    presentation.statusTone === "deny"
      ? presentation.statusTone
      : "secondary"
  ];
  const shownStatus = presentation.isDisputed
    ? copy.s128.disputed
    : presentation.statusText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        presentation.title,
        presentation.line,
        presentation.amountText,
        shownStatus,
      ].join(", ")}
      onPress={() => onPress(entry)}
      style={({ pressed }) => [
        styles.row,
        {
          paddingHorizontal: theme.spacing.cardPadding,
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderTopColor: isFirstInMonth
            ? theme.colors.border
            : theme.colors.hairline,
          borderBottomWidth: isLastInMonth ? 1 : 0,
          borderTopLeftRadius: isFirstInMonth ? theme.radii.card : 0,
          borderTopRightRadius: isFirstInMonth ? theme.radii.card : 0,
          borderBottomLeftRadius: isLastInMonth ? theme.radii.card : 0,
          borderBottomRightRadius: isLastInMonth ? theme.radii.card : 0,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <LedgerEntryIcon kind={presentation.iconKind} />
      <View style={styles.text}>
        <AppText variant="body" weight="semiBold" numberOfLines={1}>
          {presentation.title}
        </AppText>
        <AppText variant="meta" tone="secondary" numberOfLines={1}>
          {presentation.line}
        </AppText>
      </View>
      <View style={styles.trailing}>
        <Text
          style={{
            color:
              entry.status === "OWING"
                ? theme.colors.status.deny.text
                : theme.colors.textPrimary,
            fontFamily: theme.fonts.numeric.semiBold,
            fontSize: theme.fontSizes.bodySmall,
            fontVariant: ["tabular-nums"],
          }}
        >
          {presentation.amountText}
        </Text>
        {presentation.isDisputed ? (
          <View style={styles.flag}>
            <Icon
              name="warning"
              size={theme.fontSizes.meta}
              color={theme.colors.status.check.solid}
            />
            <AppText variant="meta" weight="semiBold" tone="check">
              {copy.s128.disputed}
            </AppText>
          </View>
        ) : (
          <AppText
            variant="meta"
            weight="semiBold"
            style={{ color: statusColor }}
          >
            {presentation.statusText}
          </AppText>
        )}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingVertical: 12,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 1,
  },
  text: { flex: 1, gap: 2 },
  trailing: { alignItems: "flex-end", gap: 2 },
  flag: { flexDirection: "row", alignItems: "center", gap: 4 },
});
