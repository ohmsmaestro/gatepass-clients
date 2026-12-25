import { AppText, Card, Icon, useTheme } from "@gatepass/mobile-ui";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

interface PaymentStatusCardProps {
  title: string;
  body: string;
  /** `waiting` shows the spinner; `expired` a warning mark. */
  state?: "waiting" | "expired";
}

/**
 * The status card of 37 · Bank transfer pending (Transfer.dc.html):
 * spinner, "Waiting for your transfer" and the line under it. Changes are
 * read out politely.
 */
export function PaymentStatusCard({
  title,
  body,
  state = "waiting",
}: PaymentStatusCardProps) {
  const theme = useTheme();
  return (
    <Card>
      <View
        accessible
        accessibilityLabel={copy.payments.transfer.statusLabel}
        accessibilityLiveRegion="polite"
        style={styles.row}
      >
        {state === "waiting" ? (
          <ActivityIndicator color={theme.colors.accent} />
        ) : (
          <Icon
            name="warning"
            size={theme.sizes.iconSmall}
            color={theme.colors.status.check.solid}
          />
        )}
        <View style={styles.words}>
          <AppText variant="bodySmall" weight="semiBold">
            {title}
          </AppText>
          <AppText variant="meta" tone="secondary">
            {body}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  words: { flex: 1, gap: 2 },
});
