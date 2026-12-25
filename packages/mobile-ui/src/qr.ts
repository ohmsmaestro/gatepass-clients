/**
 * Components that need `react-native-qrcode-svg`. An app imports from
 * `@gatepass/mobile-ui/qr` only when it has that library installed, so the
 * other apps keep using the main entry without it.
 */
export * from "./qr/QrCode";
