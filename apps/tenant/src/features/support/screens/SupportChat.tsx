// 65 · Support chat (SupportChat.dc.html)
import { formatRelativeDay, formatTime } from "@gatepass/core";
import {
  AppText,
  BottomSheet,
  Button,
  Screen,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StyleSheet,
  View,
} from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { watchSupportConversation } from "../../../data/realtime";
import { analytics } from "../../../lib/analytics";
import { useIsOnline } from "../../../lib/connectivity";
import {
  type PhotoSource,
  type PickedPhoto,
  pickPhoto,
} from "../../../lib/upload";
import { ChatBubble } from "../components/ChatBubble";
import { ChatComposer } from "../components/ChatComposer";
import { ChatHeader } from "../components/ChatHeader";
import { TokenDeliveredCard } from "../components/TokenDeliveredCard";
import {
  useOutgoingMessages,
  useSupportConversation,
} from "../hooks/useSupportChat";
import {
  type ChatRow,
  chatRows,
  genericCardText,
  tokenCardOf,
} from "../model/chatView";

/**
 * The user's thread with Gatepass support. The draft a help question
 * brings is put in the composer and never sent on its own. A message that
 * could not be sent stays as "Not sent. Tap to retry" and goes again with
 * the same `Idempotency-Key`.
 */
/** Within this distance of the end, the thread counts as "at the bottom". */
const NEAR_BOTTOM_DISTANCE = 80;

export function SupportChat() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"SupportChat">();
  const theme = useTheme();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const isFocused = useIsFocused();
  const conversationQuery = useSupportConversation({ isOnScreen: isFocused });
  const { outgoingMessages, send, retry } = useOutgoingMessages();
  const [text, setText] = useState(route.params?.draft ?? "");
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [isAttachSheetOpen, setAttachSheetOpen] = useState(false);
  const listReference = useRef<FlatList<ChatRow>>(null);

  const chatCopy = copy.support.chat;
  const conversation = conversationQuery.data;
  const rows = chatRows(conversation?.messages ?? [], outgoingMessages);
  const rowCount = rows.length;
  const conversationId = conversation?.id;

  // Replies arrive live while the chat is open.
  useEffect(() => {
    if (conversationId === undefined || !isFocused) {
      return undefined;
    }
    return watchSupportConversation(conversationId);
  }, [conversationId, isFocused]);

  // The thread follows new messages only while its end is on screen: a
  // reply that arrives while the user reads further up leaves the scroll
  // position alone (TEN-211). A message the user sends always shows.
  const isNearBottom = useRef(true);
  const outgoingCount = outgoingMessages.length;
  const previousOutgoingCount = useRef(outgoingCount);

  function noteScrollPosition(
    scrollEvent: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    const { contentOffset, contentSize, layoutMeasurement } =
      scrollEvent.nativeEvent;
    isNearBottom.current =
      contentSize.height - contentOffset.y - layoutMeasurement.height <
      NEAR_BOTTOM_DISTANCE;
  }

  useEffect(() => {
    const hasSentMessage = outgoingCount > previousOutgoingCount.current;
    previousOutgoingCount.current = outgoingCount;
    if (hasSentMessage) {
      isNearBottom.current = true;
    }
    if (rowCount > 0 && isNearBottom.current) {
      listReference.current?.scrollToEnd({ animated: true });
    }
  }, [rowCount, outgoingCount]);

  function sendMessage() {
    const body = text.trim();
    if (body === "" && photo === null) {
      return;
    }
    send(body, photo);
    analytics.track("support_message_sent", { has_attachment: photo !== null });
    setText("");
    setPhoto(null);
  }

  async function attach(source: PhotoSource) {
    setAttachSheetOpen(false);
    const result = await pickPhoto(source);
    if (result.outcome === "picked") {
      setPhoto(result.photo);
    } else if (result.outcome === "tooLarge") {
      showToast(chatCopy.photoTooLarge);
    } else if (result.outcome === "wrongType") {
      showToast(chatCopy.photoWrongType);
    } else if (result.outcome === "permissionDenied") {
      showToast(chatCopy.photoPermissionDenied);
    }
  }

  function renderRow(row: ChatRow) {
    if (row.kind === "day") {
      return (
        <AppText variant="meta" tone="secondary" align="center">
          {formatRelativeDay(row.at)}
        </AppText>
      );
    }
    if (row.kind === "outgoing") {
      const hasFailed = row.message.status === "failed";
      return (
        <ChatBubble
          side="mine"
          text={row.message.body}
          localPhotoUri={row.message.photo?.localUri}
          footnote={hasFailed ? chatCopy.notSent : chatCopy.sending}
          footnoteTone={hasFailed ? "deny" : "secondary"}
          accessibilityLabel={chatCopy.yourMessageLabel(
            row.message.body || chatCopy.photo,
            formatTime(row.message.createdAt),
          )}
          onPress={
            hasFailed ? () => retry(row.message.idempotencyKey) : undefined
          }
        />
      );
    }
    const message = row.message;
    const time = formatTime(message.at);
    const tokenCard = tokenCardOf(message);
    const cardText = genericCardText(message);
    const spokenText = message.body || cardText || chatCopy.photo;
    if (message.sender === "SYSTEM") {
      return (
        <AppText variant="meta" tone="secondary" align="center">
          {message.body}
        </AppText>
      );
    }
    return (
      <ChatBubble
        side={message.sender === "USER" ? "mine" : "theirs"}
        text={message.body}
        attachmentFileId={message.attachmentFileIds[0]}
        footnote={time}
        accessibilityLabel={
          message.sender === "USER"
            ? chatCopy.yourMessageLabel(spokenText, time)
            : chatCopy.supportMessageLabel(spokenText, time)
        }
        card={
          tokenCard ? (
            <TokenDeliveredCard tokenCard={tokenCard} />
          ) : cardText ? (
            <AppText variant="meta" tone="secondary">
              {cardText}
            </AppText>
          ) : undefined
        }
      />
    );
  }

  return (
    <Screen
      margin="none"
      isScrollable={false}
      footer={
        <View
          style={{
            paddingHorizontal: theme.spacing.screenMargin,
            // The same 16 pt above the header as on the scrolling screens.
            paddingTop: 16,
          }}
        >
          <ChatComposer
            text={text}
            onChangeText={setText}
            photo={photo}
            onRemovePhoto={() => setPhoto(null)}
            onAttachPress={() => setAttachSheetOpen(true)}
            onSendPress={sendMessage}
            isOffline={!isOnline}
          />
        </View>
      }
    >
      <ChatHeader
        agent={conversation?.agent}
        onBackPress={() => navigation.goBack()}
      />
      {conversation === undefined && conversationQuery.isPending ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={chatCopy.loadingLabel}
          style={styles.centred}
        >
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : conversation === undefined &&
        conversationQuery.isError &&
        outgoingMessages.length === 0 ? (
        <View
          style={[
            styles.centred,
            { paddingHorizontal: theme.spacing.screenMargin },
          ]}
        >
          <LoadFailedState
            title={chatCopy.errorTitle}
            error={conversationQuery.error}
            onRetryPress={() => void conversationQuery.refetch()}
            isRetrying={conversationQuery.isFetching}
          />
        </View>
      ) : rows.length === 0 ? (
        <View style={styles.centred}>
          <AppText variant="heading" align="center">
            {chatCopy.emptyTitle}
          </AppText>
          <AppText tone="secondary" align="center">
            {chatCopy.emptyBody}
          </AppText>
        </View>
      ) : (
        <FlatList
          ref={listReference}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item: row }) => renderRow(row)}
          onScroll={noteScrollPosition}
          scrollEventThrottle={100}
          onContentSizeChange={() => {
            if (isNearBottom.current) {
              listReference.current?.scrollToEnd({ animated: false });
            }
          }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.thread,
            { paddingHorizontal: theme.spacing.screenMargin },
          ]}
          ListFooterComponent={
            conversation?.status === "CLOSED" ? (
              <AppText variant="meta" tone="secondary" align="center">
                {chatCopy.closed}
              </AppText>
            ) : undefined
          }
        />
      )}
      <BottomSheet
        isOpen={isAttachSheetOpen}
        onClose={() => setAttachSheetOpen(false)}
        title={chatCopy.attachTitle}
      >
        <View style={styles.sheet}>
          <Button
            label={chatCopy.takePhoto}
            variant="secondary"
            onPress={() => void attach("camera")}
          />
          <Button
            label={chatCopy.choosePhoto}
            variant="secondary"
            onPress={() => void attach("library")}
          />
          <Button
            label={chatCopy.cancel}
            variant="link"
            onPress={() => setAttachSheetOpen(false)}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centred: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  thread: { paddingVertical: 16, gap: 12 },
  sheet: { gap: 10, paddingBottom: 8 },
});
