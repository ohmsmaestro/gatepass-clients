import { AppText, CodeText, Icon, useTheme, useToast } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import { copyToClipboard } from "../../../lib/externalLinks";
import type { TokenCard } from "../model/chatView";

/**
 * The rich card inside an agent's message (65): bolt icon, "Token
 * delivered" and the 20-digit token. A long press copies the digits.
 */
export function TokenDeliveredCard({ tokenCard }: { tokenCard: TokenCard }) {
  const theme = useTheme();
  const showToast = useToast();
  const title = tokenCard.title ?? copy.support.chat.tokenDelivered;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${tokenCard.formattedToken}`}
      accessibilityHint={copy.support.chat.tokenCopyHint}
      onLongPress={() => {
        void copyToClipboard(tokenCard.token).then((isCopied) => {
          if (isCopied) {
            showToast(copy.support.chat.tokenCopied);
          }
        });
      }}
      style={[
        styles.card,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: theme.colors.surfaceAlternate,
        },
      ]}
    >
      <View style={styles.title}>
        <Icon name="bolt" size={16} color={theme.colors.status.check.solid} />
        <AppText variant="meta" weight="semiBold" tone="secondary">
          {title}
        </AppText>
      </View>
      <CodeText code={tokenCard.formattedToken} dimension="medium" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, gap: 6 },
  title: { flexDirection: "row", alignItems: "center", gap: 6 },
});
