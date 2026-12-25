import {
  AppText,
  BottomSheet,
  Icon,
  type IconName,
  useTheme,
} from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

interface ProfilePhotoSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onTakePhoto: () => void;
  onChooseFromLibrary: () => void;
  /** Left out when there is no chosen photo to remove. */
  onRemovePhoto?: () => void;
}

/**
 * Not designed: where the profile photo of 140 comes from (TICKETS
 * LND-221). Choosing a row closes the sheet.
 */
export function ProfilePhotoSheet({
  isOpen,
  onClose,
  onTakePhoto,
  onChooseFromLibrary,
  onRemovePhoto,
}: ProfilePhotoSheetProps) {
  const theme = useTheme();
  const sources: {
    key: string;
    icon: IconName;
    label: string;
    isDestructive: boolean;
    onPress: () => void;
  }[] = [
    {
      key: "camera",
      icon: "image",
      label: copy.s140.takePhoto,
      isDestructive: false,
      onPress: onTakePhoto,
    },
    {
      key: "library",
      icon: "upload",
      label: copy.s140.chooseFromLibrary,
      isDestructive: false,
      onPress: onChooseFromLibrary,
    },
    ...(onRemovePhoto
      ? [
          {
            key: "remove",
            icon: "trash" as const,
            label: copy.s140.removePhoto,
            isDestructive: true,
            onPress: onRemovePhoto,
          },
        ]
      : []),
  ];
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.s140.photoSheetTitle}
    >
      <View>
        {sources.map((source, sourcePosition) => (
          <Pressable
            key={source.key}
            accessibilityRole="button"
            accessibilityLabel={source.label}
            onPress={() => {
              onClose();
              source.onPress();
            }}
            style={({ pressed }) => [
              styles.row,
              {
                minHeight: theme.sizes.field,
                borderTopColor: theme.colors.border,
                borderTopWidth:
                  sourcePosition === 0 ? 0 : StyleSheet.hairlineWidth,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Icon
              name={source.icon}
              size={theme.sizes.icon - 4}
              color={
                source.isDestructive
                  ? theme.colors.status.deny.solid
                  : theme.colors.textPrimary
              }
            />
            <AppText
              variant="bodyLarge"
              weight="medium"
              tone={source.isDestructive ? "deny" : "primary"}
              style={styles.label}
            >
              {source.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { flex: 1 },
});
