/**
 * Parts of the shell that need native modules beyond the base set
 * (`expo-crypto`, `expo-constants`, `expo-notifications`). An app imports
 * from `@gatepass/mobile-shell/native` only when it has those modules
 * installed, so the guard app can keep using the main entry without them.
 */
export * from "./device/device-info";
export * from "./pin/pin-verifier";
export * from "./pin/pin-service";
export * from "./push/expo-push-registrar";
