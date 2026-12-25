// Not designed · CaptureSheet: the camera with a shutter, then "Retake" and
// "Use photo" (GRD-143, GRD-FR-026). Used by 75, 84, 90 and the plate sheet.
import { AppText, Button, Icon, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from "react-native-vision-camera";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import type { CapturedPhoto } from "../../../app/navigation/sheets";
import { copy } from "../../../i18n/en";
import { finishSheet } from "../../../lib/sheetResults";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { fileUri, registerCapture } from "../../../services/media/mediaService";

const SHUTTER_DIAMETER = 76;
/** JPEG quality of the preview snapshot: about 80 KB at the preview size. */
const SNAPSHOT_QUALITY = 70;

/**
 * Takes one photo and puts it in the upload queue. The picture is a
 * snapshot of the preview (fast, small, no shutter lag on the reference
 * phones); where a snapshot is not available it falls back to a full
 * photo. Nothing is uploaded here: the queue sends it after the event or
 * request the photo belongs to, so the sheet works with no signal.
 */
export function CaptureSheet() {
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute<GuardRouteProp<"CaptureSheet">>();
  const kind = route.params?.kind ?? "GATE_PHOTO";
  const sheetKey = route.params?.sheetKey;
  const device = useCameraDevice("back");
  const { hasPermission, requestPermission } = useCameraPermission();
  const camera = useRef<Camera>(null);
  const hasAsked = useRef(false);
  const [photoPath, setPhotoPath] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPermission && !hasAsked.current) {
      hasAsked.current = true;
      void requestPermission();
    }
  }, [hasPermission, requestPermission]);

  // Closed by a gesture or by the system: the screen that opened it is told.
  useEffect(
    () =>
      navigation.addListener("beforeRemove", () => finishSheet(sheetKey, null)),
    [navigation, sheetKey],
  );

  function close(photo: CapturedPhoto | null) {
    finishSheet(sheetKey, photo);
    navigation.goBack();
  }
  useHardwareBack(() => close(null));

  async function handleShutterPress() {
    if (camera.current === null || isBusy) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const picture = await camera.current
        .takeSnapshot({ quality: SNAPSHOT_QUALITY })
        .catch(() => camera.current?.takePhoto());
      if (picture === undefined) {
        throw new Error("The camera returned no picture.");
      }
      setPhotoPath(picture.path);
    } catch {
      setMessage(copy.capture.failed);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleUsePress() {
    if (photoPath === null || isBusy) {
      return;
    }
    setIsBusy(true);
    const media = await registerCapture({
      kind,
      localPath: photoPath,
      contentType: "image/jpeg",
    }).catch(() => null);
    setIsBusy(false);
    if (media === null) {
      setMessage(copy.capture.failed);
      return;
    }
    close({
      mediaId: media.id,
      capturedAtMilliseconds: media.capturedAtMilliseconds,
      uri: fileUri(media.localPath),
    });
  }

  const canUseCamera = hasPermission && device !== undefined;

  return (
    <Screen
      isScrollable={false}
      margin="none"
      contentStyle={{ backgroundColor: guardDarkColors.background.app }}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.common.back}
          hitSlop={12}
          onPress={() => close(null)}
          style={[
            styles.closeButton,
            { backgroundColor: guardDarkColors.background.card },
          ]}
        >
          <Icon name="close" color={guardDarkColors.text.primary} />
        </Pressable>
        <AppText variant="headerTitle" accessibilityRole="header">
          {copy.capture.titles[kind]}
        </AppText>
        <View style={styles.closeButton} />
      </View>

      <View style={styles.viewfinder}>
        {photoPath !== null ? (
          <Image
            accessibilityIgnoresInvertColors
            source={{ uri: fileUri(photoPath) }}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
          />
        ) : canUseCamera ? (
          <Camera
            ref={camera}
            style={StyleSheet.absoluteFill}
            device={device}
            isActive
            photo
            onError={() => setMessage(copy.capture.noCamera)}
          />
        ) : (
          <View style={styles.noCamera}>
            <AppText tone="secondary" align="center">
              {hasPermission ? copy.capture.noCamera : copy.capture.permission}
            </AppText>
            {hasPermission ? null : (
              <Button
                variant="secondary"
                isBlock={false}
                label={copy.scan.openSettings}
                onPress={() => void Linking.openSettings()}
              />
            )}
          </View>
        )}
      </View>

      <View style={styles.footer}>
        {message ? (
          <AppText variant="bodySmall" tone="check" align="center">
            {message}
          </AppText>
        ) : null}
        {photoPath === null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.capture.shutter}
            accessibilityState={{ disabled: !canUseCamera || isBusy }}
            disabled={!canUseCamera || isBusy}
            onPress={() => void handleShutterPress()}
            style={[
              styles.shutter,
              {
                borderColor: guardDarkColors.text.primary,
                opacity: canUseCamera && !isBusy ? 1 : 0.4,
              },
            ]}
          >
            <View
              style={[
                styles.shutterCore,
                { backgroundColor: guardDarkColors.text.primary },
              ]}
            />
          </Pressable>
        ) : (
          <View style={styles.pair}>
            <View style={styles.pairButton}>
              <Button
                variant="secondary"
                label={copy.capture.retake}
                disabled={isBusy}
                onPress={() => setPhotoPath(null)}
              />
            </View>
            <View style={styles.pairButton}>
              <Button
                label={copy.capture.usePhoto}
                isLoading={isBusy}
                onPress={() => void handleUsePress()}
              />
            </View>
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  closeButton: {
    width: guardDarkSizes.minimumHit,
    height: guardDarkSizes.minimumHit,
    borderRadius: guardDarkSizes.minimumHit / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  viewfinder: { flex: 1, overflow: "hidden" },
  noCamera: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 32,
  },
  footer: {
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    minHeight: SHUTTER_DIAMETER + 40,
    justifyContent: "center",
  },
  shutter: {
    width: SHUTTER_DIAMETER,
    height: SHUTTER_DIAMETER,
    borderRadius: SHUTTER_DIAMETER / 2,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  shutterCore: {
    width: SHUTTER_DIAMETER - 16,
    height: SHUTTER_DIAMETER - 16,
    borderRadius: (SHUTTER_DIAMETER - 16) / 2,
  },
  pair: { flexDirection: "row", gap: 12, alignSelf: "stretch" },
  pairButton: { flex: 1 },
});
