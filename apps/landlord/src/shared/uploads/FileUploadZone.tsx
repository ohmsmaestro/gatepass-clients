import {
  type IconName,
  type UploadZoneSource,
  AppText,
  UploadZone,
} from "@gatepass/mobile-ui";
import { View, StyleSheet } from "react-native";
import { copy } from "../copy/en";
import type { FileUploads } from "./useFileUploads";

interface FileUploadZoneProps {
  /** The uploads of one field, from `useFileUploads`. */
  uploads: FileUploads;
  /** "Add proof of ownership". */
  title: string;
  /** "PDF, JPG or PNG · up to 10 MB". */
  detail?: string;
  icon?: IconName;
  isDisabled?: boolean;
  /** Red dashed border: a required file is missing. */
  isInvalid?: boolean;
}

/**
 * The dashed zone that adds a file to a form (TICKETS LND-106, LND-113).
 * A field that takes photos offers "Take photo" and "Photo library", and
 * "Choose file" beside them; a PDF-only field opens the document picker
 * directly. A refused camera or library is said under the zone.
 */
export function FileUploadZone({
  uploads,
  title,
  detail,
  icon,
  isDisabled = false,
  isInvalid = false,
}: FileUploadZoneProps) {
  const documentSource: UploadZoneSource = {
    key: "document",
    label: copy.uploads.chooseFile,
    icon: "document",
    onPress: () => void uploads.pickFiles(),
  };
  const sources: UploadZoneSource[] = uploads.offersPhotoSources
    ? [
        {
          key: "camera",
          label: copy.uploads.takePhoto,
          icon: "camera",
          onPress: () => void uploads.takePhoto(),
        },
        {
          key: "library",
          label: copy.uploads.photoLibrary,
          icon: "image",
          onPress: () => void uploads.chooseFromLibrary(),
        },
        documentSource,
      ]
    : [documentSource];
  return (
    <View style={styles.block}>
      <UploadZone
        title={title}
        detail={detail}
        icon={icon}
        sources={sources}
        isDisabled={isDisabled}
        isInvalid={isInvalid}
      />
      {uploads.sourceProblem ? (
        <AppText variant="label" tone="deny" accessibilityLiveRegion="polite">
          {uploads.sourceProblem === "camera"
            ? copy.uploads.cameraAccessNeeded
            : copy.uploads.libraryAccessNeeded}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
});
