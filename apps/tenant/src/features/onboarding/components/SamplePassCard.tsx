import { formatGateCode } from "@gatepass/core";
import {
  AppText,
  Card,
  CodeText,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

const CODE_TILE_EDGE = 72;
/** A fixed pattern that only looks like a code; it cannot be scanned. */
const CODE_TILE_PATTERN = [
  [true, true, false, true, true],
  [true, false, true, false, true],
  [false, true, true, true, false],
  [true, false, true, false, true],
  [true, true, false, true, true],
] as const;

interface SamplePassCardProps {
  guestName: string;
  /** "House 12 · Palm Estate" */
  homeLabel: string | undefined;
}

/**
 * The sample guest pass of the first-run coach. Built in the app from fixed
 * values (code "100 200"); no pass is created and nothing is sent.
 */
export function SamplePassCard({ guestName, homeLabel }: SamplePassCardProps) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={copy.firstRun.samplePassLabel}>
      <Card variant="hero" style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.identity}>
            <AppText variant="eyebrow" tone="secondary">
              {copy.firstRun.sampleCardLabel}
            </AppText>
            <AppText variant="section">{guestName}</AppText>
            {homeLabel ? (
              <AppText variant="bodySmall" tone="secondary">
                {homeLabel}
              </AppText>
            ) : null}
          </View>
          <StatusPill tone="neutral" label={copy.firstRun.sampleChip} />
        </View>
        <View style={styles.codeRow}>
          <View
            style={[
              styles.codeTile,
              {
                borderRadius: theme.radii.button,
                borderColor: theme.colors.border,
              },
            ]}
          >
            {CODE_TILE_PATTERN.map((patternRow, rowPosition) => (
              <View key={rowPosition} style={styles.patternRow}>
                {patternRow.map((isFilled, cellPosition) => (
                  <View
                    key={cellPosition}
                    style={[
                      styles.patternCell,
                      isFilled
                        ? { backgroundColor: theme.colors.textPrimary }
                        : null,
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
          <View style={styles.codeText}>
            <AppText variant="label" tone="secondary">
              {copy.firstRun.gateCodeLabel}
            </AppText>
            <CodeText code={formatGateCode(copy.firstRun.sampleGateCode)} />
            <AppText variant="bodySmall" tone="secondary">
              {copy.firstRun.sampleValidity}
            </AppText>
          </View>
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  identity: { flex: 1, gap: 2 },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  codeTile: {
    width: CODE_TILE_EDGE,
    height: CODE_TILE_EDGE,
    padding: 8,
    gap: 3,
    borderWidth: 1,
  },
  patternRow: { flex: 1, flexDirection: "row", gap: 3 },
  patternCell: { flex: 1, borderRadius: 2 },
  codeText: { flex: 1, gap: 2 },
});
