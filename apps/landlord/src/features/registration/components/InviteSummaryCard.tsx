import { AppText, Icon, ThemeProvider, useTheme } from "@gatepass/mobile-ui";
import { coreColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";

interface InviteSummaryCardProps {
  /** "Invited by Palm Estate RA" */
  title: string;
  /** "Landlord · 3 units, Block C" */
  detail: string;
}

/** The dark card at the top of 104: who invited the landlord, and for what. */
export function InviteSummaryCard({ title, detail }: InviteSummaryCardProps) {
  return (
    <ThemeProvider scheme="brand">
      <InviteSummaryCardContent title={title} detail={detail} />
    </ThemeProvider>
  );
}

function InviteSummaryCardContent({ title, detail }: InviteSummaryCardProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${title}. ${detail}`}
      style={[
        styles.card,
        {
          backgroundColor: coreColors.nightGreen,
          borderRadius: theme.radii.card,
        },
      ]}
    >
      <View
        style={[
          styles.tile,
          {
            backgroundColor: coreColors.lime,
            borderRadius: theme.radii.field,
          },
        ]}
      >
        <Icon name="building" size={22} color={coreColors.nightGreen} />
      </View>
      <View style={styles.text}>
        <AppText variant="body" weight="bold">
          {title}
        </AppText>
        <AppText variant="bodySmall" tone="secondary">
          {detail}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  tile: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 2 },
});
