import { lineColors, statusColors } from "@gatepass/tokens";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

interface FileRowProps {
  fileName: string;
  /** "PDF · 2.4 MB · your estate will check it". */
  detail: string;
  /** `uploading` shows a spinner; `failed` shows the detail in red with a retry. */
  status?: "ready" | "uploading" | "failed";
  /** "Remove file". */
  removeAccessibilityLabel: string;
  onRemovePress?: () => void;
  /** "Retry"; shown when the upload failed. */
  retryLabel?: string;
  onRetryPress?: () => void;
}

const FILE_TILE_EDGE = 40;

/** An attached file: document tile, name, detail line and a red bin. */
export function FileRow({
  fileName,
  detail,
  status = "ready",
  removeAccessibilityLabel,
  onRemovePress,
  retryLabel,
  onRetryPress,
}: FileRowProps) {
  const theme = useTheme();
  const touchPadding = (theme.sizes.touchTarget - FILE_TILE_EDGE) / 2;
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
        {status === "uploading" ? (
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
      </View>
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
      {onRemovePress ? (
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
