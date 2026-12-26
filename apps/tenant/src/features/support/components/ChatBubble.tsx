import { coreColors } from "@gatepass/tokens";
import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import type { ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import { useAttachmentUrl } from "../hooks/useSupportChat";

interface ChatBubbleProps {
  /** `mine` right and green; `theirs` left and white. */
  side: "mine" | "theirs";
  text: string;
  /** "9:41 am", or the sending / not-sent line. */
  footnote: string;
  footnoteTone?: "secondary" | "deny";
  /** A stored photo of the message. */
  attachmentFileId?: string;
  /** A photo still on this phone (a message being sent). */
  localPhotoUri?: string;
  /** The rich card under the words, e.g. the token card. */
  card?: ReactNode;
  accessibilityLabel: string;
  /** Set for a failed message: the whole bubble retries. */
  onPress?: () => void;
}

const BUBBLE_TAIL_RADIUS = 6;
const PHOTO_EDGE_LENGTH = 180;

/** One message of the support chat (65) with its time underneath. */
export function ChatBubble({
  side,
  text,
  footnote,
  footnoteTone = "secondary",
  attachmentFileId,
  localPhotoUri,
  card,
  accessibilityLabel,
  onPress,
}: ChatBubbleProps) {
  const theme = useTheme();
  const isMine = side === "mine";
  const attachmentUrl = useAttachmentUrl(attachmentFileId);
  const photoUri = localPhotoUri ?? attachmentUrl.data;
  const hasPhoto = localPhotoUri !== undefined || attachmentFileId !== undefined;

  const bubble = (
    <View
      style={[
        styles.bubble,
        {
          borderRadius: theme.radii.card,
          backgroundColor: isMine ? theme.colors.accent : theme.colors.surface,
          borderColor: isMine ? theme.colors.accent : theme.colors.hairline,
        },
        isMine
          ? { borderBottomRightRadius: BUBBLE_TAIL_RADIUS }
          : { borderBottomLeftRadius: BUBBLE_TAIL_RADIUS },
      ]}
    >
      {hasPhoto ? (
        photoUri ? (
          <Image
            source={{ uri: photoUri }}
            accessibilityLabel={copy.support.chat.photo}
            style={[styles.photo, { borderRadius: theme.radii.tile }]}
          />
        ) : (
          <View
            accessibilityLabel={copy.support.chat.photo}
            style={[
              styles.photo,
              styles.photoPlaceholder,
              {
                borderRadius: theme.radii.tile,
                backgroundColor: theme.colors.surfaceAlternate,
              },
            ]}
          >
            <Icon name="image" size={24} color={theme.colors.textPlaceholder} />
          </View>
        )
      ) : null}
      {text !== "" ? (
        <AppText
          variant="body"
          style={isMine ? { color: coreColors.white } : undefined}
        >
          {text}
        </AppText>
      ) : null}
      {card}
    </View>
  );

  return (
    <View style={[styles.row, isMine ? styles.mine : styles.theirs]}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${accessibilityLabel}. ${footnote}`}
          onPress={onPress}
          style={styles.pressable}
        >
          {bubble}
        </Pressable>
      ) : (
        <View
          accessible
          accessibilityLabel={accessibilityLabel}
          style={styles.pressable}
        >
          {bubble}
        </View>
      )}
      <AppText
        variant="meta"
        tone={footnoteTone}
        accessibilityRole={footnoteTone === "deny" ? "alert" : undefined}
      >
        {footnote}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4, maxWidth: "82%" },
  mine: { alignSelf: "flex-end", alignItems: "flex-end" },
  theirs: { alignSelf: "flex-start", alignItems: "flex-start" },
  pressable: { maxWidth: "100%" },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
  },
  photo: { width: PHOTO_EDGE_LENGTH, height: PHOTO_EDGE_LENGTH },
  photoPlaceholder: { alignItems: "center", justifyContent: "center" },
});
