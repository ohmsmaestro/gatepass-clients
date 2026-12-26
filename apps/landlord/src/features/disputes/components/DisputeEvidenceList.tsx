import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { useState } from "react";
import { Image } from "expo-image";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { THUMBNAIL_CACHE_POLICY } from "../../../shared/uploads/thumbnailCache";
import { useDisputeEvidenceUrl } from "../hooks/useDisputeQueries";
import type { CaptionedEvidence } from "../model/disputeView";
import { EvidenceViewer } from "./EvidenceViewer";

const THUMBNAIL_EDGE = 56;

interface DisputeEvidenceListProps {
  evidence: readonly CaptionedEvidence[];
}

/**
 * Thumbnails of the evidence with their captions ("Tenant's evidence:
 * handwritten receipt"); a tap opens the file in the full-screen viewer.
 */
export function DisputeEvidenceList({ evidence }: DisputeEvidenceListProps) {
  if (evidence.length === 0) {
    return null;
  }
  return (
    <View style={styles.list}>
      {evidence.map((captionedEvidence) => (
        <DisputeEvidenceRow
          key={captionedEvidence.key}
          captionedEvidence={captionedEvidence}
        />
      ))}
    </View>
  );
}

function DisputeEvidenceRow({
  captionedEvidence,
}: {
  captionedEvidence: CaptionedEvidence;
}) {
  const theme = useTheme();
  const { evidence, caption } = captionedEvidence;
  const evidenceLink = useDisputeEvidenceUrl(evidence);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [isPicture, setIsPicture] = useState(true);
  const url = evidenceLink.url;

  const thumbnail = (
    <View
      style={[
        styles.thumbnail,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: theme.colors.surfaceAlternate,
          borderColor: theme.colors.border,
        },
      ]}
    >
      {evidenceLink.isLoading ? (
        <ActivityIndicator color={theme.colors.accent} />
      ) : url !== null && isPicture ? (
        <Image
          // The link is short-lived; the file id keeps the cached picture
          // findable under the next link (LND-244).
          source={{ uri: url, cacheKey: evidence.fileId }}
          cachePolicy={THUMBNAIL_CACHE_POLICY}
          contentFit="cover"
          style={styles.picture}
          onError={() => setIsPicture(false)}
        />
      ) : (
        <Icon
          name={url === null ? "image" : "document"}
          size={theme.sizes.icon}
          color={theme.colors.textSecondary}
        />
      )}
    </View>
  );
  const captionText = (
    <View style={styles.caption}>
      <AppText variant="bodySmall" tone="secondary">
        {caption}
      </AppText>
      {evidenceLink.isUnavailable ? (
        <AppText variant="meta" tone="deny">
          {copy.s131.evidenceUnavailable}
        </AppText>
      ) : null}
    </View>
  );

  if (url === null) {
    return (
      <View style={styles.row}>
        {evidence.fileId === undefined ? null : thumbnail}
        {captionText}
      </View>
    );
  }
  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={copy.s131.openEvidence(caption)}
        style={styles.row}
        onPress={() => setIsViewerOpen(true)}
      >
        {thumbnail}
        {captionText}
      </Pressable>
      <EvidenceViewer
        url={isViewerOpen ? url : null}
        cacheKey={evidence.fileId}
        caption={caption}
        onClose={() => setIsViewerOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumbnail: {
    width: THUMBNAIL_EDGE,
    height: THUMBNAIL_EDGE,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  picture: { width: THUMBNAIL_EDGE, height: THUMBNAIL_EDGE },
  caption: { flex: 1, gap: 2 },
});
