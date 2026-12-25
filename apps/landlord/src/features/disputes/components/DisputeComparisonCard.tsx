import { AppText, Card, MoneyText, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import {
  type DisputeDetail,
  type DisputeSide,
  captionedEvidence,
  tenantSaysSide,
  yourRecordSide,
} from "../model/disputeView";
import { DisputeEvidenceList } from "./DisputeEvidenceList";

const SHOWN_WITH_THE_CLAIM = ["TENANT", "SUPPORT"] as const;

interface DisputeComparisonCardProps {
  dispute: DisputeDetail;
}

/**
 * Both versions of the contested record side by side ("YOUR RECORD" and,
 * on amber, "TENANT SAYS"), the tenant's statement in quotes and their
 * evidence.
 */
export function DisputeComparisonCard({ dispute }: DisputeComparisonCardProps) {
  const theme = useTheme();
  const statement = dispute.statement.trim();
  const evidence = captionedEvidence(dispute, SHOWN_WITH_THE_CLAIM);
  return (
    <Card isPadded={false} style={styles.card}>
      <View accessibilityLabel={copy.s131.comparison} style={styles.sides}>
        <ComparisonSide
          title={copy.s131.yourRecord}
          side={yourRecordSide(dispute)}
        />
        <ComparisonSide
          title={copy.s131.tenantSays}
          side={tenantSaysSide(dispute)}
          isClaim
        />
      </View>
      {statement.length > 0 || evidence.length > 0 ? (
        <View
          style={[styles.statement, { borderTopColor: theme.colors.hairline }]}
        >
          {statement.length > 0 ? (
            <AppText variant="bodySmall">
              {copy.s131.statement(statement)}
            </AppText>
          ) : null}
          <DisputeEvidenceList evidence={evidence} />
        </View>
      ) : null}
    </Card>
  );
}

interface ComparisonSideProps {
  title: string;
  side: DisputeSide;
  /** The tenant's column: amber background and eyebrow. */
  isClaim?: boolean;
}

function ComparisonSide({ title, side, isClaim = false }: ComparisonSideProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.side,
        isClaim && { backgroundColor: theme.colors.status.check.background },
      ]}
    >
      <AppText variant="eyebrow" tone={isClaim ? "check" : "secondary"}>
        {title}
      </AppText>
      {side.amountKobo !== null ? (
        <MoneyText amountKobo={side.amountKobo} dimension="large" />
      ) : side.headline !== null ? (
        <AppText variant="bodyLarge" weight="semiBold">
          {side.headline}
        </AppText>
      ) : null}
      {side.detail !== null ? (
        <AppText variant="meta" tone="secondary">
          {side.detail}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: "hidden" },
  sides: { flexDirection: "row" },
  side: { flex: 1, padding: 16, gap: 4 },
  statement: { padding: 16, gap: 12, borderTopWidth: 1 },
});
