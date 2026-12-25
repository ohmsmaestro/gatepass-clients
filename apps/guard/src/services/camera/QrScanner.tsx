import { useIsFocused } from "@react-navigation/native";
import { useEffect, useRef } from "react";
import { AppState, StyleSheet } from "react-native";
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useCodeScanner,
} from "react-native-vision-camera";

export type CameraAccess = "granted" | "notAsked" | "denied";

/** Camera permission for the scanner: asked once, on the first scan. */
export function useCameraAccess() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const hasAsked = useRef(false);
  const access: CameraAccess = hasPermission
    ? "granted"
    : hasAsked.current
      ? "denied"
      : "notAsked";

  useEffect(() => {
    if (!hasPermission && !hasAsked.current) {
      hasAsked.current = true;
      void requestPermission();
    }
  }, [hasPermission, requestPermission]);

  return { access, hasPermission };
}

interface QrScannerProps {
  /** Off while a verdict is being worked out or another screen is on top. */
  isActive: boolean;
  isTorchOn: boolean;
  /** The text of a QR code in view; called again for every frame it stays. */
  onCode: (text: string) => void;
  /** No usable camera, or the camera stopped. */
  onError: () => void;
}

/**
 * The back camera reading QR codes only (GRD-FR-030). The preview fills its
 * parent; the caller draws the viewfinder over it and owns de-duplication.
 */
export function QrScanner({
  isActive,
  isTorchOn,
  onCode,
  onError,
}: QrScannerProps) {
  const device = useCameraDevice("back");
  const isFocused = useIsFocused();
  const latestOnCode = useRef(onCode);
  latestOnCode.current = onCode;
  const latestOnError = useRef(onError);
  latestOnError.current = onError;

  const codeScanner = useCodeScanner({
    codeTypes: ["qr"],
    onCodeScanned: (codes) => {
      const text = codes[0]?.value;
      if (text) {
        latestOnCode.current(text);
      }
    },
  });

  useEffect(() => {
    if (device === undefined) {
      latestOnError.current();
    }
  }, [device]);

  if (device === undefined) {
    return null;
  }
  return (
    <Camera
      style={StyleSheet.absoluteFill}
      device={device}
      isActive={isActive && isFocused && AppState.currentState === "active"}
      codeScanner={codeScanner}
      torch={isTorchOn && device.hasTorch ? "on" : "off"}
      onError={() => latestOnError.current()}
    />
  );
}
