import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Build variant, set by the EAS profile (see eas.json).
 * Each variant installs side by side with its own identifier.
 */
type AppVariant = "development" | "preview" | "production";

const APP_VARIANT = (process.env.APP_VARIANT ?? "development") as AppVariant;

const BASE_IDENTIFIER = "ng.gatepass.landlord";

const VARIANT_SETTINGS: Record<
  AppVariant,
  {
    nameSuffix: string;
    identifierSuffix: string;
    apiUrl: string;
    /** The EAS Update channel of this build (see eas.json). */
    updatesChannel: string;
  }
> = {
  development: {
    nameSuffix: " (Dev)",
    identifierSuffix: ".dev",
    apiUrl: "https://api.dev.gatepass.ng/api/v1",
    updatesChannel: "dev",
  },
  preview: {
    nameSuffix: " (Staging)",
    identifierSuffix: ".staging",
    apiUrl: "https://api.staging.gatepass.ng/api/v1",
    updatesChannel: "preview",
  },
  production: {
    nameSuffix: "",
    identifierSuffix: "",
    apiUrl: "https://api.gatepass.ng/api/v1",
    updatesChannel: "production",
  },
};

const variantSettings = VARIANT_SETTINGS[APP_VARIANT];
const applicationIdentifier = `${BASE_IDENTIFIER}${variantSettings.identifierSuffix}`;

/**
 * The EAS project of this app, from the build environment. Without it
 * (local builds, exports) over-the-air updates are off; it is an id, not a
 * secret, but it is kept out of the repository with the other EAS values.
 */
const easProjectId = process.env.EAS_PROJECT_ID?.trim() || undefined;

/**
 * The host of invite links (`https://gatepass.ng/i/{code}`). The platform
 * serves `apple-app-site-association` and `assetlinks.json` for it
 * (PLT-170 / PLT-147); until it does, the links open in the browser.
 */
const UNIVERSAL_LINK_HOST = "gatepass.ng";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Gatepass Landlord${variantSettings.nameSuffix}`,
  slug: "gatepass-landlord",
  version: "0.1.0",
  scheme: "gatepass-landlord",
  orientation: "portrait",
  userInterfaceStyle: "light",
  platforms: ["ios", "android"],
  // An over-the-air update can only reach a binary with the same native
  // fingerprint (ARCHITECTURE: release). Channels are set per EAS profile.
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    enabled: easProjectId !== undefined,
    ...(easProjectId === undefined
      ? {}
      : { url: `https://u.expo.dev/${easProjectId}` }),
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0,
  },
  ios: {
    bundleIdentifier: applicationIdentifier,
    supportsTablet: false,
    associatedDomains: [`applinks:${UNIVERSAL_LINK_HOST}`],
  },
  android: {
    package: applicationIdentifier,
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          { scheme: "https", host: UNIVERSAL_LINK_HOST, pathPrefix: "/i/" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  plugins: [
    "expo-dev-client",
    "expo-font",
    "expo-secure-store",
    "expo-updates",
    "expo-notifications",
    [
      "expo-image-picker",
      {
        // 140 · Profile: "Take photo" and "Choose from library".
        cameraPermission:
          "Gatepass uses the camera to take your profile photo.",
        photosPermission:
          "Gatepass uses your photos to set your profile photo.",
        microphonePermission: false,
      },
    ],
  ],
  extra: {
    appVariant: APP_VARIANT,
    updatesChannel: variantSettings.updatesChannel,
    ...(easProjectId === undefined ? {} : { eas: { projectId: easProjectId } }),
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? variantSettings.apiUrl,
    publicWebUrl: "https://gatepass.ng",
    tenantAppUrl: "gatepass://",
    estateConsoleUrl: "https://console.gatepass.ng",
    // Development switch: mounts every navigator group and the route list.
    designPreview:
      APP_VARIANT === "development" &&
      process.env.EXPO_PUBLIC_DESIGN_PREVIEW === "true",
    // 146 "Landlord desk": in-app support chat; "false" sends it to WhatsApp.
    supportChat: process.env.EXPO_PUBLIC_SUPPORT_CHAT !== "false",
    // Fallbacks for when the help content gave no number (E.164).
    supportPhone: process.env.EXPO_PUBLIC_SUPPORT_PHONE ?? "+2347000428372",
    supportWhatsApp:
      process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP ?? "+2347000428372",
  },
});
