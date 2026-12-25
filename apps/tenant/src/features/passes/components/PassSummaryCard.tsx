import {
  AppText,
  Avatar,
  CodeText,
  HeroCard,
  StatusPill,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import {
  type Pass,
  type PassStatusChip,
  passDisplayName,
  passGateCode,
  passSummaryLine,
  passValidityLabel,
  passValidityRange,
} from "../model/passView";

interface PassSummaryCardProps {
  pass: Pass;
  statusChip: PassStatusChip;
  /** "Any · Palm Estate" or the gate's name. */
  gateText: string;
  now: Date;
}

/**
 * Dark pass card of 22: avatar tile, name, "Guest · 1 person · single
 * entry", the status chip, the gate code and the Valid / Gate columns.
 */
export function PassSummaryCard({
  pass,
  statusChip,
  gateText,
  now,
}: PassSummaryCardProps) {
  const displayName = passDisplayName(pass);
  return (
    <HeroCard accessibilityLabel={copy.passes.detail.cardLabel}>
      <View style={styles.heading}>
        <Avatar initials={initialsOf(displayName)} tone="lime" shape="tile" />
        <View style={styles.headingWords}>
          <AppText variant="section">{displayName}</AppText>
          <AppText variant="bodySmall" tone="secondary">
            {passSummaryLine(pass)}
          </AppText>
        </View>
        <StatusPill tone={statusChip.tone} label={statusChip.label} />
      </View>
      <View style={styles.code}>
        <AppText variant="meta" tone="secondary">
          {copy.passes.gateCodeLabel}
        </AppText>
        <CodeText code={passGateCode(pass) ?? copy.passes.noCode} />
      </View>
      <CardColumns
        columns={[
          {
            label: passValidityLabel(pass, now),
            value: passValidityRange(pass),
          },
          { label: copy.passes.detail.gateLabel, value: gateText },
        ]}
      />
    </HeroCard>
  );
}

function CardColumns({
  columns,
}: {
  columns: readonly { label: string; value: string }[];
}) {
  const theme = useTheme();
  return (
    <View style={[styles.columns, { borderTopColor: theme.colors.hairline }]}>
      {columns.map((column) => (
        <View
          key={column.label}
          accessible
          accessibilityLabel={`${column.label}: ${column.value}`}
          accessibilityLiveRegion="polite"
          style={styles.column}
        >
          <AppText variant="meta" tone="secondary">
            {column.label}
          </AppText>
          <AppText variant="bodySmall" weight="bold">
            {column.value}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", gap: 12 },
  headingWords: { flex: 1, gap: 2 },
  code: { marginTop: 18, gap: 2 },
  columns: {
    flexDirection: "row",
    gap: 16,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  column: { flex: 1, gap: 2 },
});
