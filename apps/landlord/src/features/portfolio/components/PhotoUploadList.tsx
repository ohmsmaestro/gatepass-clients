import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { copy } from "../../../shared/copy/en";
import { FileUploadZone } from "../../../shared/uploads/FileUploadZone";
import { uploadFailureMessage } from "../../../shared/uploads/UploadedFileRow";
import type { FileUploads } from "../../../shared/uploads/useFileUploads";

interface PhotoUploadListProps {
  /** "Photos (optional)". */
  label: string;
  /** "Add photos". */
  addTitle: string;
  /** "Up to 10 · shown to invited tenants". */
  addDetail: string;
  /** Names a photo for screen readers, by position (one-based). */
  photoName: (position: number) => string;
  photos: FileUploads;
  isDisabled?: boolean;
}

const THUMBNAIL_EDGE = 72;
const REMOVE_BUTTON_EDGE = 24;

/**
 * Optional photos of a property or unit (113, 116): the dashed "Add photos"
 * button, then thumbnails with a remove button each. A photo that is still
 * going up shows a spinner; a failed one is outlined in red and retried by
 * pressing it. Thumbnails are not designed (TICKETS LND-148).
 */
export function PhotoUploadList({
  label,
  addTitle,
  addDetail,
  photoName,
  photos,
  isDisabled = false,
}: PhotoUploadListProps) {
  const theme = useTheme();
  const firstFailedPhoto = photos.files.find(
    (photo) => photo.status === "failed" && photo.failure !== null,
  );
  const failure = photos.pickFailure ?? firstFailedPhoto?.failure ?? null;
  return (
    <View style={styles.block}>
      <AppText variant="label" weight="semiBold" tone="label">
        {label}
      </AppText>
      {photos.files.length > 0 ? (
        <View style={styles.thumbnails}>
          {photos.files.map((photo, photoPosition) => {
            const isFailed = photo.status === "failed";
            return (
              <View key={photo.localId} style={styles.thumbnailSlot}>
                <Pressable
                  accessibilityRole={isFailed ? "button" : "image"}
                  accessibilityLabel={
                    isFailed
                      ? `${photoName(photoPosition + 1)}. ${copy.uploads.failed}. ${copy.uploads.retry}`
                      : photo.status === "uploading"
                        ? `${photoName(photoPosition + 1)}. ${copy.uploads.uploading}`
                        : photoName(photoPosition + 1)
                  }
                  disabled={!isFailed || photo.failure === "TOO_LARGE"}
                  onPress={() => photos.retryFile(photo.localId)}
                  style={[
                    styles.thumbnail,
                    {
                      borderRadius: theme.radii.tile,
                      borderColor: isFailed
                        ? theme.colors.status.deny.border
                        : theme.colors.border,
                      backgroundColor: theme.colors.surfaceAlternate,
                    },
                  ]}
                >
                  {photo.localUri ? (
                    <Image
                      source={{ uri: photo.localUri }}
                      style={[
                        styles.image,
                        { opacity: photo.status === "ready" ? 1 : 0.4 },
                      ]}
                    />
                  ) : (
                    <Icon name="image" color={theme.colors.textPlaceholder} />
                  )}
                  {photo.status === "uploading" ? (
                    <ActivityIndicator
                      color={theme.colors.accent}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : null}
                  {isFailed ? (
                    <View style={[StyleSheet.absoluteFill, styles.centered]}>
                      <Icon
                        name="warning"
                        color={theme.colors.status.deny.solid}
                      />
                    </View>
                  ) : null}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={copy.uploads.removePhoto(
                    photoPosition + 1,
                  )}
                  hitSlop={10}
                  disabled={isDisabled}
                  onPress={() => photos.removeFile(photo.localId)}
                  style={[
                    styles.remove,
                    {
                      borderRadius: theme.radii.pill,
                      backgroundColor: theme.colors.textPrimary,
                    },
                  ]}
                >
                  <Icon name="close" size={14} color={theme.colors.surface} />
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}
      {photos.canAddMore ? (
        <FileUploadZone
          uploads={photos}
          icon="image"
          title={addTitle}
          detail={addDetail}
          isDisabled={isDisabled}
        />
      ) : null}
      {failure ? (
        <AppText variant="label" tone="deny" accessibilityLiveRegion="polite">
          {uploadFailureMessage(failure)}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  thumbnails: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  thumbnailSlot: { width: THUMBNAIL_EDGE, height: THUMBNAIL_EDGE },
  thumbnail: {
    width: THUMBNAIL_EDGE,
    height: THUMBNAIL_EDGE,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderWidth: 1,
  },
  image: { width: THUMBNAIL_EDGE, height: THUMBNAIL_EDGE },
  centered: { alignItems: "center", justifyContent: "center" },
  remove: {
    position: "absolute",
    top: -6,
    right: -6,
    width: REMOVE_BUTTON_EDGE,
    height: REMOVE_BUTTON_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
