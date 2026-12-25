import type { ConfigContext, ExpoConfig } from "expo/config";
import { type ConfigPlugin, withAndroidManifest } from "expo/config-plugins";

/**
 * Build variant, set by the EAS profile (see eas.json).
 * Each variant installs side by side with its own identifier.
 */
type AppVariant = "development" | "preview" | "production";

const APP_VARIANT = (process.env.APP_VARIANT ?? "development") as AppVariant;

const BASE_IDENTIFIER = "ng.gatepass.tenant";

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

/**
 * App links the app asks the OS about with `Linking.canOpenURL` before
 * opening them: WhatsApp (pass sharing falls back to the share sheet when
 * it is not installed) and the SMS composer. iOS needs the schemes in
 * `LSApplicationQueriesSchemes`; Android 11+ needs `<queries>` entries.
 */
const QUERIED_URL_SCHEMES = ["whatsapp", "sms"] as const;

const withQueriedUrlSchemes: ConfigPlugin = (expoConfig) =>
  withAndroidManifest(expoConfig, (manifestConfig) => {
    const manifest = manifestConfig.modResults.manifest;
    const schemeIntents = QUERIED_URL_SCHEMES.map((urlScheme) => ({
      action: [{ $: { "android:name": "android.intent.action.VIEW" } }],
      data: [{ $: { "android:scheme": urlScheme } }],
    }));
    manifest.queries = [...(manifest.queries ?? []), { intent: schemeIntents }];
    return manifestConfig;
  });

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Gatepass${variantSettings.nameSuffix}`,
  slug: "gatepass-tenant",
  version: "0.1.0",
  scheme: "gatepass",
  orientation: "portrait",
  userInterfaceStyle: "light",
  platforms: ["ios", "android"],
  ios: {
    bundleIdentifier: applicationIdentifier,
    supportsTablet: false,
    infoPlist: {
      LSApplicationQueriesSchemes: [...QUERIED_URL_SCHEMES],
    },
  },
  android: {
    package: applicationIdentifier,
  },
  plugins: [
    "expo-dev-client",
    "expo-font",
    "expo-secure-store",
    [
      "expo-notifications",
      {
        // A push that names no channel lands on "Gate activity"; the app
        // creates the six channels at start (TEN-113).
        defaultChannel: "gate-activity",
        // iOS wakes the app for a data-only push (walk-in recap, expiry).
        enableBackgroundRemoteNotifications: true,
      },
    ],
    "expo-web-browser",
    [
      "expo-contacts",
      {
        // Asked only when "Pick from contacts" is tapped on New pass (19).
        contactsPermission:
          "Gatepass reads the name of the contact you pick to fill in a pass. Nothing from your contacts is uploaded.",
      },
    ],
    [
      "expo-image-picker",
      {
        // Asked only when "Change photo" (50) or the chat's attach button (65) is tapped.
        photosPermission:
          "Gatepass opens your photos so you can choose a profile photo or a picture to send to support.",
        cameraPermission:
          "Gatepass uses the camera so you can take a profile photo or a picture to send to support.",
        microphonePermission: false,
      },
    ],
    // A plugin written in this file is passed as a function; Expo runs it
    // like a named one, but the config type only lists the named forms.
    withQueriedUrlSchemes as unknown as string,
  ],
  extra: {
    appVariant: APP_VARIANT,
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? variantSettings.apiUrl,
    // Left out, the app derives it from the API URL (`wss://<host>/ws`).
    wsUrl: process.env.EXPO_PUBLIC_WS_URL,
    publicWebUrl: "https://gatepass.ng",
    landlordAppUrl: "gatepass-landlord://",
    guardAppUrl: "gatepass-guard://",
    // Development switch: mounts every navigator group and the route list.
    designPreview:
      APP_VARIANT === "development" &&
      process.env.EXPO_PUBLIC_DESIGN_PREVIEW === "true",
  },
});
