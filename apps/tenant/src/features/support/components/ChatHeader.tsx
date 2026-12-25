import { AppText, Avatar, IconButton, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import type { SupportConversation } from "../api/supportApi";

interface ChatHeaderProps {
  /** The agent on the thread; left out until one has joined. */
  agent: SupportConversation["agent"];
  onBackPress: () => void;
}

/**
 * Header of the support chat (65): back, the agent's initials, "Tobi ·
 * Gatepass support" and "Online"; before an agent joins, "Gatepass
 * support" and "Typically replies in ~3 min".
 */
export function ChatHeader({ agent, onBackPress }: ChatHeaderProps) {
  const theme = useTheme();
  const chatCopy = copy.support.chat;
  const statusLine = agent
    ? agent.online
      ? chatCopy.online
      : chatCopy.typicalReply
    : chatCopy.typicalReply;
  return (
    <View
      style={[
        styles.header,
        {
          paddingHorizontal: theme.spacing.screenMargin,
          borderBottomColor: theme.colors.hairline,
        },
      ]}
    >
      <IconButton
        icon="chevronLeft"
        accessibilityLabel={copy.common.back}
        onPress={onBackPress}
      />
      <Avatar
        initials={agent ? agent.initials : chatCopy.genericInitials}
        tone="dark"
        dimension="compact"
      />
      <View style={styles.words}>
        <AppText variant="body" weight="semiBold" accessibilityRole="header">
          {agent ? chatCopy.agentName(agent.firstName) : chatCopy.genericName}
        </AppText>
        <AppText variant="meta" tone={agent?.online ? "allow" : "secondary"}>
          {statusLine}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  words: { flex: 1, gap: 2 },
});
