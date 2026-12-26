import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { DisputeDetail } from "../model/disputeView";
import { DisputeComparisonCard } from "./DisputeComparisonCard";

const REPORTER_TILE_EDGE = 44;

interface DisputeRecordProps {
  dispute: DisputeDetail;
}

/**
 * The part of 131 every state shows: who reported the problem with the
 * record's label and the case reference, then both versions of the record.
 */
export function DisputeRecord({ dispute }: DisputeRecordProps) {
  const theme = useTheme();
  return (
    <>
      <View style={styles.reporter}>
        <View
          style={[
            styles.reporterTile,
            {
              borderRadius: theme.radii.pill,
              backgroundColor: theme.colors.status.allow.background,
            },
          ]}
        >
          <Icon
            name="person"
            size={theme.sizes.icon}
            color={theme.colors.accent}
          />
        </View>
        <View style={styles.reporterText}>
          <AppText variant="body" weight="semiBold">
            {dispute.tenantName
              ? copy.s131.reportedAProblem(dispute.tenantName)
              : copy.s131.tenantReportedAProblem}
          </AppText>
          <AppText variant="meta" tone="secondary" selectable>
            {copy.s131.reporterDetail(
              dispute.yourRecord.label,
              dispute.reference,
            )}
          </AppText>
        </View>
      </View>
      <DisputeComparisonCard dispute={dispute} />
    </>
  );
}

const styles = StyleSheet.create({
  reporter: { flexDirection: "row", alignItems: "center", gap: 12 },
  reporterTile: {
    width: REPORTER_TILE_EDGE,
    height: REPORTER_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
  reporterText: { flex: 1, gap: 2 },
});
