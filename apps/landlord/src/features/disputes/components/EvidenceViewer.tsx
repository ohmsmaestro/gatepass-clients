import {
  AppText,
  Button,
  IconButton,
  ThemeProvider,
  useTheme,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { Image } from "expo-image";
import { Linking, Modal, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { copy } from "../../../shared/copy/en";
import { THUMBNAIL_CACHE_POLICY } from "../../../shared/uploads/thumbnailCache";

interface EvidenceViewerProps {
  /** The file to show; `null` keeps the viewer closed. */
  url: string | null;
  /** Names the picture in the cache when the link changes (the file id). */
  cacheKey?: string;
  /** Read by screen readers and written under the picture. */
  caption: string;
  onClose: () => void;
}

/**
 * Full-screen viewer of a piece of evidence. A picture is shown whole; a
 * file that is not a picture (a PDF) is offered to open outside the app.
 */
export function EvidenceViewer({
  url,
  cacheKey,
  caption,
  onClose,
}: EvidenceViewerProps) {
  return (
    <Modal
      visible={url !== null}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <ThemeProvider scheme="brand">
        {url === null ? null : (
          <EvidenceViewerFrame
            url={url}
            cacheKey={cacheKey}
            caption={caption}
            onClose={onClose}
          />
        )}
      </ThemeProvider>
    </Modal>
  );
}

interface EvidenceViewerFrameProps {
  url: string;
  cacheKey?: string;
  caption: string;
  onClose: () => void;
}

function EvidenceViewerFrame({
  url,
  cacheKey,
  caption,
  onClose,
}: EvidenceViewerFrameProps) {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const [canShowPicture, setCanShowPicture] = useState(true);
  useEffect(() => {
    setCanShowPicture(true);
  }, [url]);

  return (
    <View
      accessibilityViewIsModal
      style={[
        styles.frame,
        {
          backgroundColor: theme.colors.background,
          paddingTop: safeAreaInsets.top + 8,
          paddingBottom: safeAreaInsets.bottom + 16,
          paddingHorizontal: theme.spacing.screenMargin,
        },
      ]}
    >
      <View style={styles.closeRow}>
        <IconButton
          icon="close"
          accessibilityLabel={copy.s131.closeViewer}
          onPress={onClose}
        />
      </View>
      {canShowPicture ? (
        <Image
          source={{ uri: url, cacheKey }}
          cachePolicy={THUMBNAIL_CACHE_POLICY}
          contentFit="contain"
          accessibilityLabel={caption}
          style={styles.picture}
          onError={() => setCanShowPicture(false)}
        />
      ) : (
        <View style={styles.notShown}>
          <AppText variant="body" tone="secondary" align="center">
            {copy.s131.evidenceNotShown}
          </AppText>
          <Button
            label={copy.s131.openFile}
            variant="secondary"
            dimension="medium"
            isBlock={false}
            onPress={() => void Linking.openURL(url)}
          />
        </View>
      )}
      <AppText variant="bodySmall" tone="secondary" align="center">
        {caption}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, gap: 12 },
  closeRow: { flexDirection: "row", justifyContent: "flex-end" },
  picture: { flex: 1, alignSelf: "stretch" },
  notShown: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
});
