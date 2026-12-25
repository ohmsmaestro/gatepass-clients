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
    updatesChannel: "development",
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
  name: `Gatepass${variantSettings.nameSuffix}`,
  slug: "gatepass-tenant",
  version: "0.1.0",
  scheme: "gatepass",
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
    infoPlist: {
      LSApplicationQueriesSchemes: [...QUERIED_URL_SCHEMES],
    },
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
    updatesChannel: variantSettings.updatesChannel,
    ...(easProjectId === undefined ? {} : { eas: { projectId: easProjectId } }),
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
