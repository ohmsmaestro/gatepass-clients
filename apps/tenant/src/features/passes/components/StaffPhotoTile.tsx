import {
  Avatar,
  BottomSheet,
  ListCard,
  ListRow,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { PhotoSource } from "../../../lib/upload";
import type { StaffPhotoProblem } from "../hooks/useStaffPhoto";

const staffCopy = copy.staffAndEventPasses.staff;

/** The words for why a staff photo was not attached. */
export function staffPhotoProblemMessage(problem: StaffPhotoProblem): string {
  switch (problem) {
    case "permissionDenied":
      return staffCopy.photoPermissionDenied;
    case "tooLarge":
      return staffCopy.photoTooLarge;
    case "wrongType":
      return staffCopy.photoWrongType;
    case "offline":
      return copy.common.offline;
    case "uploadFailed":
      return staffCopy.photoUploadFailed;
  }
}

interface StaffPhotoTileProps {
  /** The staff member's name: the initials when there is no photo. */
  displayName: string;
  /** The photo to draw: the one just picked, or the one on the pass. */
  photoUri?: string | null;
  isUploading: boolean;
  /** Not tappable: the pass has ended, the user may not edit, or the phone is offline. */
  isDisabled: boolean;
  onChoosePhoto: (source: PhotoSource) => void;
  /** Offered in the sheet when there is a photo to take off. */
  onRemovePhoto?: () => void;
}

/**
 * The staff member's tile on the staff pass (24): their photo, or their
 * initials. The tile is the control: a tap opens the sheet to take or
 * choose a photo, or to remove the one that is there. Guards see the photo
 * at the gate.
 */
export function StaffPhotoTile({
  displayName,
  photoUri,
  isUploading,
  isDisabled,
  onChoosePhoto,
  onRemovePhoto,
}: StaffPhotoTileProps) {
  const theme = useTheme();
  const [isSheetOpen, setSheetOpen] = useState(false);
  const edgeLength = theme.sizes.avatarSmall;

  function choose(source: PhotoSource) {
    setSheetOpen(false);
    onChoosePhoto(source);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          photoUri ? staffCopy.changePhoto : staffCopy.addPhoto
        }
        accessibilityState={{ disabled: isDisabled, busy: isUploading }}
        disabled={isDisabled || isUploading}
        hitSlop={(theme.sizes.touchTarget - edgeLength) / 2}
        onPress={() => setSheetOpen(true)}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        {photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={{
              width: edgeLength,
              height: edgeLength,
              borderRadius: theme.radii.pill,
            }}
          />
        ) : (
          <Avatar initials={initialsOf(displayName) || "+"} tone="purple" />
        )}
        {isUploading ? (
          <View
            style={[
              styles.busy,
              {
                borderRadius: theme.radii.pill,
                backgroundColor: theme.colors.surface,
              },
            ]}
          >
            <ActivityIndicator
              color={theme.colors.accent}
              accessibilityLabel={staffCopy.photoUploading}
            />
          </View>
        ) : null}
      </Pressable>
      <BottomSheet
        isOpen={isSheetOpen}
        onClose={() => setSheetOpen(false)}
        title={staffCopy.photoSheetTitle}
      >
        <View style={styles.sheet}>
          <ListCard accessibilityLabel={staffCopy.photoSheetTitle}>
            <ListRow
              title={staffCopy.takePhoto}
              onPress={() => choose("camera")}
            />
            <ListRow
              title={staffCopy.chooseFromLibrary}
              onPress={() => choose("library")}
            />
            {photoUri && onRemovePhoto ? (
              <ListRow
                title={staffCopy.removePhoto}
                onPress={() => {
                  setSheetOpen(false);
                  onRemovePhoto();
                }}
              />
            ) : null}
          </ListCard>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  busy: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.8,
  },
  sheet: { paddingBottom: 8 },
});
