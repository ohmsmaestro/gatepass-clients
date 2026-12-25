import { coreColors } from "@gatepass/tokens";
import { View } from "react-native";
import QRCode from "react-native-qrcode-svg";

interface QrCodeProps {
  /** The text the code carries, e.g. a signed pass token. */
  value: string;
  /** Edge length of the white tile in points, quiet zone included. */
  size?: number;
  /** Read by screen readers: "QR code". */
  accessibilityLabel: string;
}

/** Four modules of white around the code, as scanners expect. */
const QUIET_ZONE = 12;
const TILE_RADIUS = 16;

/**
 * QR code on a white tile with a quiet zone, error correction M. Always
 * dark on white, also on dark cards, so gate phones can scan it.
 */
export function QrCode({ value, size = 200, accessibilityLabel }: QrCodeProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{
        width: size,
        height: size,
        padding: QUIET_ZONE,
        borderRadius: TILE_RADIUS,
        backgroundColor: coreColors.white,
      }}
    >
      <QRCode
        value={value}
        size={size - QUIET_ZONE * 2}
        ecl="M"
        color={coreColors.ink}
        backgroundColor={coreColors.white}
      />
    </View>
  );
}
