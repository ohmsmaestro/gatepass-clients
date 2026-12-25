import { AppText, Button, Icon, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import {
  type OfflinePassQueueItem,
  rejectedPassSentence,
} from "../offline/offlinePassCreation";

interface RejectedPassRowProps {
  queuedPass: OfflinePassQueueItem;
  onRemovePress: () => void;
}

/**
 * A pass made offline that the platform refused (TEN-152): a red row that
 * says why and that the code will not work, with "Remove".
 */
export function RejectedPassRow({
  queuedPass,
  onRemovePress,
}: RejectedPassRowProps) {
  const theme = useTheme();
  const name =
    queuedPass.guestName ?? queuedPass.company ?? copy.passes.unnamedGuest;
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.row,
        {
          borderRadius: theme.radii.card,
          borderColor: theme.colors.status.deny.border,
          backgroundColor: theme.colors.status.deny.background,
        },
      ]}
    >
      <Icon name="warning" size={18} color={theme.colors.status.deny.solid} />
      <AppText
        variant="bodySmall"
        style={[styles.words, { color: theme.colors.status.deny.text }]}
      >
        {rejectedPassSentence(queuedPass)}
      </AppText>
      <Button
        label={copy.passes.offline.remove}
        accessibilityLabel={copy.passes.offline.removeLabel(name)}
        variant="secondary"
        dimension="small"
        isBlock={false}
        onPress={onRemovePress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderWidth: 1,
  },
  words: { flex: 1 },
});
