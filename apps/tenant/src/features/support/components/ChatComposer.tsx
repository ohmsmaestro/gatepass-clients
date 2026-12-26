import { coreColors } from "@gatepass/tokens";
import { OfflineWriteNotice } from "@gatepass/mobile-shell/native";
import { Icon, IconButton, useTheme } from "@gatepass/mobile-ui";
import { Image, StyleSheet, TextInput, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { PickedPhoto } from "../../../lib/upload";

interface ChatComposerProps {
  text: string;
  onChangeText: (text: string) => void;
  /** The photo waiting to go with the next message. */
  photo: PickedPhoto | null;
  onRemovePhoto: () => void;
  onAttachPress: () => void;
  onSendPress: () => void;
  /** Offline: the whole composer is off and the field reads "No internet". */
  isOffline: boolean;
}

export const MESSAGE_MAXIMUM_LENGTH = 2000;
const INPUT_MAXIMUM_HEIGHT = 112;
const PHOTO_PREVIEW_EDGE_LENGTH = 56;

/** The composer of the support chat (65): "+", the message field and send. */
export function ChatComposer({
  text,
  onChangeText,
  photo,
  onRemovePhoto,
  onAttachPress,
  onSendPress,
  isOffline,
}: ChatComposerProps) {
  const theme = useTheme();
  const chatCopy = copy.support.chat;
  const canSend = !isOffline && (text.trim() !== "" || photo !== null);
  return (
    <View style={styles.composer}>
      {photo ? (
        <View style={styles.preview}>
          <Image
            source={{ uri: photo.localUri }}
            accessibilityLabel={chatCopy.photoAttached}
            style={[styles.previewPhoto, { borderRadius: theme.radii.small }]}
          />
          <IconButton
            icon="close"
            variant="plain"
            accessibilityLabel={chatCopy.removePhoto}
            onPress={onRemovePhoto}
          />
        </View>
      ) : null}
      <View style={styles.row}>
        <IconButton
          icon="plus"
          accessibilityLabel={chatCopy.attachLabel}
          disabled={isOffline}
          onPress={onAttachPress}
        />
        <TextInput
          accessibilityLabel={chatCopy.messageLabel}
          placeholder={
            isOffline ? chatCopy.offline : chatCopy.messagePlaceholder
          }
          placeholderTextColor={theme.colors.textPlaceholder}
          value={text}
          onChangeText={onChangeText}
          editable={!isOffline}
          multiline
          maxLength={MESSAGE_MAXIMUM_LENGTH}
          style={[
            styles.input,
            {
              minHeight: theme.sizes.iconButton,
              borderRadius: theme.radii.card,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              color: theme.colors.textPrimary,
              fontFamily: theme.fonts.interface.regular,
              fontSize: theme.fontSizes.body,
              opacity: isOffline ? 0.5 : 1,
            },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={chatCopy.sendLabel}
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={onSendPress}
          style={[
            styles.send,
            {
              width: theme.sizes.iconButton,
              height: theme.sizes.iconButton,
              borderRadius: theme.radii.pill,
              backgroundColor: theme.colors.accent,
              opacity: canSend ? 1 : 0.4,
            },
          ]}
        >
          <Icon name="upload" size={20} color={coreColors.white} />
        </Pressable>
      </View>
      <OfflineWriteNotice message={copy.common.needsInternet} />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { gap: 8 },
  preview: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewPhoto: {
    width: PHOTO_PREVIEW_EDGE_LENGTH,
    height: PHOTO_PREVIEW_EDGE_LENGTH,
  },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  input: {
    flex: 1,
    maxHeight: INPUT_MAXIMUM_HEIGHT,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
  },
  send: { alignItems: "center", justifyContent: "center" },
});
