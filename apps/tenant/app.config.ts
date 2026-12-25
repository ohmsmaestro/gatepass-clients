import type { ConfigContext, ExpoConfig } from "expo/config";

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
  },
  android: {
    package: applicationIdentifier,
  },
  plugins: [
    "expo-dev-client",
    "expo-font",
    "expo-secure-store",
    "expo-notifications",
    "expo-web-browser",
  ],
  extra: {
    appVariant: APP_VARIANT,
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? variantSettings.apiUrl,
    publicWebUrl: "https://gatepass.ng",
    landlordAppUrl: "gatepass-landlord://",
    guardAppUrl: "gatepass-guard://",
    // Development switch: mounts every navigator group and the route list.
    designPreview:
      APP_VARIANT === "development" &&
      process.env.EXPO_PUBLIC_DESIGN_PREVIEW === "true",
  },
});
