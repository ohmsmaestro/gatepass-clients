import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Build variant, set by the EAS profile (see eas.json).
 * Each variant installs side by side with its own identifier.
 */
type AppVariant = "development" | "preview" | "production";

const APP_VARIANT = (process.env.APP_VARIANT ?? "development") as AppVariant;

const BASE_IDENTIFIER = "ng.gatepass.guard";

const VARIANT_SETTINGS: Record<
  AppVariant,
  { nameSuffix: string; identifierSuffix: string; apiUrl: string }
> = {
  development: {
    nameSuffix: " (Dev)",
    identifierSuffix: ".dev",
    apiUrl: "https://api.dev.gatepass.ng/api/v1",
  },
  preview: {
    nameSuffix: " (Staging)",
    identifierSuffix: ".staging",
    apiUrl: "https://api.staging.gatepass.ng/api/v1",
  },
  production: {
    nameSuffix: "",
    identifierSuffix: "",
    apiUrl: "https://api.gatepass.ng/api/v1",
  },
};

const variantSettings = VARIANT_SETTINGS[APP_VARIANT];
const applicationIdentifier = `${BASE_IDENTIFIER}${variantSettings.identifierSuffix}`;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Gatepass Guard${variantSettings.nameSuffix}`,
  slug: "gatepass-guard",
  version: "0.1.0",
  scheme: "gatepass-guard",
  orientation: "portrait",
  userInterfaceStyle: "light",
  platforms: ["android"],
  ios: {
    bundleIdentifier: applicationIdentifier,
    supportsTablet: false,
  },
  android: {
    package: applicationIdentifier,
  },
  plugins: [
    "expo-dev-client",
    "expo-font",
    "expo-secure-store",
    "react-native-libsodium",
    [
      "react-native-vision-camera",
      {
        cameraPermissionText:
          "Gatepass Guard uses the camera to scan visitors' passes.",
        enableCodeScanner: true,
      },
    ],
    [
      "expo-audio",
      {
        microphonePermission:
          "Gatepass Guard uses the microphone to record a voice note for an incident report.",
      },
    ],
    "expo-notifications",
  ],
  extra: {
    appVariant: APP_VARIANT,
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? variantSettings.apiUrl,
    // Development switch: mounts every stack and the route list.
    designPreview:
      APP_VARIANT === "development" &&
      process.env.EXPO_PUBLIC_DESIGN_PREVIEW === "true",
  },
});
