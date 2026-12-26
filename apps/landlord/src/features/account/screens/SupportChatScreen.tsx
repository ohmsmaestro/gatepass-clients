// Not designed · Support chat (TICKETS LND-227)
import type { Schema } from "@gatepass/api-client";
import {
  AppText,
  EmptyState,
  HeaderBar,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { FlatList, Linking, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { useSubmissionKey } from "../../../shared/api/submissionKey";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { SupportComposer } from "../components/SupportComposer";
import { SupportMessageBubble } from "../components/SupportMessageBubble";
import { useSupportChannels } from "../hooks/useHelpArticles";
import {
  useSendSupportMessage,
  useSupportConversation,
} from "../hooks/useSupportConversation";
import { whatsAppLink } from "../model/helpArticles";
import {
  SUPPORT_MESSAGE_MAXIMUM_LENGTH,
  type SupportMessageView,
  supportMessageBody,
  supportMessageViews,
} from "../model/supportConversation";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

/**
 * The chat with the landlord desk: the messages, a composer and "Send". The
 * composer starts with `prefilledMessage` ("Payment {reference}" from
 * "Report" on 129). No conversation yet is an empty chat with the composer.
 * With the chat switched off for the build, the same text goes to WhatsApp
 * instead. Back → the previous screen (146 when there is none).
 */
export function SupportChatScreen() {
  const route = useLandlordRoute<"SupportChat">();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openHelp);
  const showToast = useToast();
  const supportChannels = useSupportChannels();
  const conversationQuery = useSupportConversation(
    supportChannels.isChatEnabled,
  );
  const sendMessage = useSendSupportMessage();
  const { keyFor, renewKey } = useSubmissionKey();
  const isOffline = useWritesDisabledOffline();
  // Optional chaining: in design preview the route can be opened bare.
  const prefilledMessage = route.params?.prefilledMessage ?? "";
  const [draft, setDraft] = useState(prefilledMessage);
  const [sentMessages, setSentMessages] = useState<
    Schema<"LandlordSupportMessage">[]
  >([]);

  const conversation = conversationQuery.data;
  const messages = supportMessageViews(conversation, sentMessages);
  const messageBody = supportMessageBody(draft);
  const agent = conversation?.agent;

  function send() {
    if (messageBody === null) {
      return;
    }
    const requestBody = { body: messageBody };
    sendMessage.mutate(
      { body: messageBody, idempotencyKey: keyFor(requestBody) },
      {
        onSuccess(sentMessage) {
          renewKey();
          setSentMessages((earlierMessages) => [
            ...earlierMessages,
            sentMessage,
          ]);
          setDraft("");
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "IDEMPOTENCY_KEY_REUSED") {
            renewKey();
          }
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : generalErrorMessage(error),
          );
        },
      },
    );
  }

  function openWhatsApp() {
    Linking.openURL(
      whatsAppLink(supportChannels.whatsAppNumber, prefilledMessage),
    ).catch(() => showToast(copy.s146.whatsAppFailed));
  }

  function renderMessage({ item: message }: { item: SupportMessageView }) {
    return (
      <SupportMessageBubble
        sender={message.sender}
        body={message.body}
        sentAt={message.sentAt}
        accessibilityLabel={
          message.sender === "USER"
            ? copy.supportChat.sentByYou(message.body, message.sentAt)
            : copy.supportChat.sentBySupport(message.body, message.sentAt)
        }
      />
    );
  }

  function renderConversation() {
    if (conversation === undefined && sentMessages.length === 0) {
      if (conversationQuery.isError) {
        return (
          <LoadFailedState
            error={conversationQuery.error}
            onRetryPress={() => void conversationQuery.refetch()}
            isRetrying={conversationQuery.isFetching}
          />
        );
      }
      if (conversationQuery.isLoading) {
        return (
          <SkeletonGroup accessibilityLabel={copy.supportChat.loading}>
            <SkeletonBlock height={56} width="70%" shape="card" />
            <View style={styles.skeletonReply}>
              <SkeletonBlock height={72} width="70%" shape="card" />
            </View>
            <SkeletonBlock height={56} width="60%" shape="card" />
          </SkeletonGroup>
        );
      }
    }
    if (messages.length === 0) {
      return (
        <EmptyState
          icon="chat"
          title={copy.supportChat.emptyTitle}
          body={copy.supportChat.emptyBody}
        />
      );
    }
    return (
      <FlatList
        inverted
        data={messages}
        keyExtractor={(message) => message.id}
        renderItem={renderMessage}
        style={styles.fill}
        contentContainerStyle={styles.messages}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />
    );
  }

  if (!supportChannels.isChatEnabled) {
    return (
      <Screen>
        <HeaderBar
          title={copy.supportChat.title}
          backAccessibilityLabel={copy.common.back}
          onBackPress={goBack}
        />
        <EmptyState
          icon="chat"
          title={copy.supportChat.whatsAppTitle}
          body={copy.supportChat.whatsAppBody}
          action={{
            label: copy.supportChat.openWhatsApp,
            onPress: openWhatsApp,
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      isScrollable={false}
      contentStyle={fixedHeaderScreenStyle}
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <SupportComposer
            value={draft}
            onChangeText={setDraft}
            onSendPress={send}
            accessibilityLabel={copy.supportChat.composerLabel}
            placeholder={copy.supportChat.composerPlaceholder}
            sendLabel={copy.supportChat.send}
            maximumLength={SUPPORT_MESSAGE_MAXIMUM_LENGTH}
            isSendDisabled={messageBody === null || isOffline}
            isSending={sendMessage.isPending}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.supportChat.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      {conversation !== undefined ? (
        <StaleDataBanner
          error={conversationQuery.error}
          dataUpdatedAt={conversationQuery.dataUpdatedAt}
          onRetryPress={() => void conversationQuery.refetch()}
        />
      ) : null}
      {agent ? (
        <AppText variant="meta" tone="secondary" align="center">
          {agent.online
            ? copy.supportChat.agentOnline(agent.firstName)
            : copy.supportChat.agentAssigned(agent.firstName)}
        </AppText>
      ) : null}
      <View style={styles.fill}>{renderConversation()}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  messages: { gap: 12, paddingVertical: 12 },
  skeletonReply: { alignItems: "flex-end" },
  footer: { gap: 8 },
});
