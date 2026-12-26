import { lineColors, statusColors } from "@gatepass/tokens";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

interface FileRowProps {
  fileName: string;
  /** "PDF · 2.4 MB · your estate will check it". */
  detail: string;
  /**
   * `uploading` shows a spinner, or a progress bar when `progress` is
   * given; `failed` shows the detail in red with a retry.
   */
  status?: "ready" | "uploading" | "failed";
  /** Share of the upload that is done, 0 to 1. Read only while `uploading`. */
  progress?: number;
  /** "Cancel"; shown in place of the bin while the upload runs. */
  cancelLabel?: string;
  onCancelPress?: () => void;
  /** "Remove file". */
  removeAccessibilityLabel: string;
  onRemovePress?: () => void;
  /** "Retry"; shown when the upload failed. */
  retryLabel?: string;
  onRetryPress?: () => void;
}

const FILE_TILE_EDGE = 40;
const PROGRESS_TRACK_HEIGHT = 4;

/** An attached file: document tile, name, detail line and a red bin. */
export function FileRow({
  fileName,
  detail,
  status = "ready",
  progress,
  cancelLabel,
  onCancelPress,
  removeAccessibilityLabel,
  onRemovePress,
  retryLabel,
  onRetryPress,
}: FileRowProps) {
  const theme = useTheme();
  const touchPadding = (theme.sizes.touchTarget - FILE_TILE_EDGE) / 2;
  const progressShare =
    status === "uploading" && progress !== undefined
      ? Math.min(1, Math.max(0, progress))
      : null;
  const canCancel =
    status === "uploading" &&
    cancelLabel !== undefined &&
    onCancelPress !== undefined;
  return (
    <View
      style={[
        styles.row,
        {
          borderRadius: theme.radii.field,
          borderColor:
            status === "failed"
              ? theme.colors.status.deny.border
              : theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <View
        style={[
          styles.tile,
          {
            borderRadius: theme.radii.tile,
            backgroundColor: statusColors.allow.tint,
          },
        ]}
      >
        {status === "uploading" && progressShare === null ? (
          <ActivityIndicator color={theme.colors.accent} />
        ) : (
          <Icon
            name="document"
            size={theme.sizes.icon - 4}
            color={theme.colors.accent}
          />
        )}
      </View>
      <View style={styles.text}>
        <AppText variant="bodySmall" weight="semiBold" numberOfLines={1}>
          {fileName}
        </AppText>
        <AppText
          variant="meta"
          tone={status === "failed" ? "deny" : "secondary"}
          accessibilityLiveRegion="polite"
          numberOfLines={2}
        >
          {detail}
        </AppText>
        {progressShare === null ? null : (
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{
              min: 0,
              max: 100,
              now: Math.round(progressShare * 100),
            }}
            style={[
              styles.progressTrack,
              {
                borderRadius: theme.radii.pill,
                backgroundColor: theme.colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progressShare * 100)}%`,
                  borderRadius: theme.radii.pill,
                  backgroundColor: theme.colors.accent,
                },
              ]}
            />
          </View>
        )}
      </View>
      {canCancel ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={onCancelPress}
        >
          <AppText variant="bodySmall" weight="bold" tone="secondary">
            {cancelLabel}
          </AppText>
        </Pressable>
      ) : null}
      {status === "failed" && retryLabel && onRetryPress ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={onRetryPress}
        >
          <AppText variant="bodySmall" weight="bold" tone="accent">
            {retryLabel}
          </AppText>
        </Pressable>
      ) : null}
      {onRemovePress && !canCancel ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={removeAccessibilityLabel}
          hitSlop={touchPadding}
          onPress={onRemovePress}
          style={[
            styles.tile,
            {
              borderRadius: theme.radii.tile,
              backgroundColor: statusColors.deny.background,
            },
          ]}
        >
          <Icon
            name="trash"
            size={theme.sizes.iconSmall}
            color={statusColors.deny.solid}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

interface UploadButtonProps {
  /** "Add photos". */
  title: string;
  /** "Up to 10 · shown to invited tenants". */
  detail?: string;
  icon?: IconName;
  onPress: () => void;
  isDisabled?: boolean;
  /** Red dashed border: a required file is missing. */
  isInvalid?: boolean;
}

/** Dashed button that opens the file or photo picker. */
export function UploadButton({
  title,
  detail,
  icon = "upload",
  onPress,
  isDisabled = false,
  isInvalid = false,
}: UploadButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.upload,
        {
          borderRadius: theme.radii.field,
          borderColor: isInvalid
            ? theme.colors.status.deny.border
            : lineColors.dashed,
          opacity: isDisabled ? 0.5 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon
        name={icon}
        size={theme.sizes.icon - 2}
        color={theme.colors.accent}
      />
      <View style={styles.text}>
        <AppText variant="bodySmall" weight="bold" tone="accent">
          {title}
        </AppText>
        {detail ? (
          <AppText variant="meta" tone="secondary">
            {detail}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

export interface UploadZoneSource {
  /** Stable name of the source: "camera", "library", "document". */
  key: string;
  /** "Take photo". */
  label: string;
  icon: IconName;
  onPress: () => void;
}

interface UploadZoneProps {
  /** "Add proof of ownership". */
  title: string;
  /** "PDF, JPG or PNG · up to 10 MB". */
  detail?: string;
  icon?: IconName;
  /**
   * Where a file can come from. With one source the whole zone is the
   * button; with more, each source is a pill under the title.
   */
  sources: readonly UploadZoneSource[];
  isDisabled?: boolean;
  /** Red dashed border: a required file is missing. */
  isInvalid?: boolean;
}

/**
 * Dashed zone that adds a file from the camera, the photo library or the
 * document picker. The same look as `UploadButton`, with one pill per
 * source when there is more than one.
 */
export function UploadZone({
  title,
  detail,
  icon = "upload",
  sources,
  isDisabled = false,
  isInvalid = false,
}: UploadZoneProps) {
  const theme = useTheme();
  const onlySource = sources.length === 1 ? sources[0] : undefined;
  if (onlySource !== undefined) {
    return (
      <UploadButton
        title={title}
        detail={detail}
        icon={icon}
        onPress={onlySource.onPress}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
      />
    );
  }
  return (
    <View
      style={[
        styles.zone,
        {
          borderRadius: theme.radii.field,
          borderColor: isInvalid
            ? theme.colors.status.deny.border
            : lineColors.dashed,
          opacity: isDisabled ? 0.5 : 1,
        },
      ]}
    >
      <View style={styles.zoneHeading}>
        <Icon
          name={icon}
          size={theme.sizes.icon - 2}
          color={theme.colors.accent}
        />
        <View style={styles.text}>
          <AppText variant="bodySmall" weight="bold" tone="accent">
            {title}
          </AppText>
          {detail ? (
            <AppText variant="meta" tone="secondary">
              {detail}
            </AppText>
          ) : null}
        </View>
      </View>
      <View style={styles.zoneSources}>
        {sources.map((source) => (
          <Pressable
            key={source.key}
            accessibilityRole="button"
            accessibilityLabel={`${title}. ${source.label}`}
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            hitSlop={(theme.sizes.touchTarget - ZONE_SOURCE_HEIGHT) / 2}
            onPress={source.onPress}
            style={({ pressed }) => [
              styles.zoneSource,
              {
                borderRadius: theme.radii.pill,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Icon
              name={source.icon}
              size={theme.sizes.iconSmall}
              color={theme.colors.accent}
            />
            <AppText variant="label" weight="bold" tone="accent">
              {source.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const ZONE_SOURCE_HEIGHT = 36;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  tile: {
    width: FILE_TILE_EDGE,
    height: FILE_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 2 },
  progressTrack: {
    height: PROGRESS_TRACK_HEIGHT,
    marginTop: 4,
    overflow: "hidden",
  },
  progressFill: { height: PROGRESS_TRACK_HEIGHT },
  zone: {
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  zoneHeading: { flexDirection: "row", alignItems: "center", gap: 12 },
  zoneSources: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  zoneSource: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: ZONE_SOURCE_HEIGHT,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  upload: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
});
