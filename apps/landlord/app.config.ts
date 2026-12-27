import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Build variant, set by the EAS profile (see eas.json).
 * Each variant installs side by side with its own identifier.
 */
type AppVariant = "development" | "preview" | "production";

const APP_VARIANT = (process.env.APP_VARIANT ?? "development") as AppVariant;

/**
 * The platform the build talks to (ARCHITECTURE section 13). It follows
 * the variant (`development` → `dev`, `preview` → `staging`, `production`
 * → `production`); `APP_ENVIRONMENT=mock` points a development build at
 * the contract's mock server instead (`npm run mock` in
 * gatepass-api/api-contract, Prism on port 4010). `mock` is ignored
 * outside the development variant.
 */
type AppEnvironment = "mock" | "dev" | "staging" | "production";

const VARIANT_ENVIRONMENT: Record<AppVariant, AppEnvironment> = {
  development: "dev",
  preview: "staging",
  production: "production",
};

const APP_ENVIRONMENT: AppEnvironment =
  APP_VARIANT === "development" && process.env.APP_ENVIRONMENT === "mock"
    ? "mock"
    : VARIANT_ENVIRONMENT[APP_VARIANT];

/**
 * The mock server on the machine that runs it. An Android emulator
 * reaches that machine at `http://10.0.2.2:4010`: set
 * `EXPO_PUBLIC_MOCK_API_URL` (or `EXPO_PUBLIC_API_URL`) for it.
 */
const MOCK_API_URL =
  process.env.EXPO_PUBLIC_MOCK_API_URL ?? "http://localhost:4010";

/**
 * The version of the app. A development build may be given another one
 * with `APP_VERSION_OVERRIDE` (in `.env.local`), for a local platform whose
 * minimum supported version is above this one: without it every call is
 * answered `426 APP_UPDATE_REQUIRED`. Ignored outside development.
 */
const APP_VERSION =
  (APP_VARIANT === "development"
    ? process.env.APP_VERSION_OVERRIDE?.trim()
    : undefined) || "0.1.0";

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
 * App Transport Security on iOS. A development build talks to Metro and to
 * a local platform over plain HTTP (`http://localhost:8080` from the
 * simulator), so it allows local networking and insecure loads from
 * `localhost` only. Preview and production stay HTTPS-only, the same rule
 * as cleartext traffic on Android.
 */
const IOS_APP_TRANSPORT_SECURITY =
  APP_VARIANT === "development"
    ? {
        NSAllowsArbitraryLoads: false,
        NSAllowsLocalNetworking: true,
        NSExceptionDomains: {
          localhost: { NSExceptionAllowsInsecureHTTPLoads: true },
        },
      }
    : { NSAllowsArbitraryLoads: false, NSAllowsLocalNetworking: false };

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

/**
 * The oldest iOS version the app installs on: 16.4, the same as the tenant
 * app. LND-NFR-010 asked for iOS 15, but Expo SDK 58 and its modules do
 * not link below iOS 16.4 (`pod install` leaves every Expo module out of a
 * 15.1 target), so 16.4 is the lowest value that builds. It is also what
 * the SDK sets when nothing is given; it is written here so the minimum is
 * a decision of this file and not a default that moves with an upgrade.
 */
const IOS_DEPLOYMENT_TARGET = "16.4";
/** Android 8.0 (API 26), as LND-NFR-010 asks and as the tenant app sets. */
const ANDROID_MINIMUM_SDK_VERSION = 26;

/**
 * Certificate pinning (LND-245). The pins come from the build
 * environment (`GATEPASS_CERTIFICATE_PINS` and the variables beside it,
 * read by `certificatePinningFromEnvironment`); the repository holds none.
 * Without them the build is not pinned. A development build is never
 * pinned: it also talks to the Metro server and to local platforms over
 * plain HTTP, which the pinned network configuration would refuse.
 */
const CERTIFICATE_PINNING_PLUGIN =
  "../../packages/mobile-shell/plugins/withCertificatePinning.cjs";

const PINS_FROM_ENVIRONMENT_MODULE =
  "../../packages/mobile-shell/plugins/certificatePinningFromEnvironment.cjs";

interface PinsModule {
  certificatePinningFromEnvironment: (
    apiUrl: string,
    environmentVariables: Record<string, string | undefined>,
  ) => CertificatePinning | null;
}

interface CertificatePinning {
  hosts: string[];
  pins: string[];
  identity: string;
  expiresOn?: string;
}

function readCertificatePinning(apiUrl: string): CertificatePinning | null {
  if (APP_VARIANT === "development") {
    return null;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pinningModule = require(PINS_FROM_ENVIRONMENT_MODULE) as PinsModule;
  return pinningModule.certificatePinningFromEnvironment(apiUrl, process.env);
}

const apiUrl =
  process.env.EXPO_PUBLIC_API_URL ??
  (APP_ENVIRONMENT === "mock" ? MOCK_API_URL : variantSettings.apiUrl);
const certificatePinning = readCertificatePinning(apiUrl);

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Gatepass Landlord${variantSettings.nameSuffix}`,
  slug: "gatepass-landlord",
  version: APP_VERSION,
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
    deploymentTarget: IOS_DEPLOYMENT_TARGET,
    associatedDomains: [`applinks:${UNIVERSAL_LINK_HOST}`],
    infoPlist: {
      NSAppTransportSecurity: IOS_APP_TRANSPORT_SECURITY,
      // The app uses only the encryption iOS itself provides (HTTPS).
      ITSAppUsesNonExemptEncryption: false,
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
    // The keychain items are read without Face ID, so no usage string.
    ["expo-secure-store", { faceIDPermission: false }],
    "expo-updates",
    "expo-notifications",
    [
      "expo-build-properties",
      { android: { minSdkVersion: ANDROID_MINIMUM_SDK_VERSION } },
    ],
    // Statements and receipts are handed to the system share sheet.
    "expo-sharing",
    [
      "expo-image-picker",
      {
        // 140 · Profile, and the photos and documents attached to forms
        // (113, 116, 124, 130, 131): "Take photo" and the photo library.
        cameraPermission:
          "Gatepass uses the camera to take your profile photo and photos you attach.",
        photosPermission:
          "Gatepass uses your photos to set your profile photo and attach photos you choose.",
        microphonePermission: false,
      },
    ],
    ...(certificatePinning === null
      ? []
      : [
          [CERTIFICATE_PINNING_PLUGIN, certificatePinning] as [
            string,
            CertificatePinning,
          ],
        ]),
  ],
  extra: {
    appVariant: APP_VARIANT,
    appEnvironment: APP_ENVIRONMENT,
    updatesChannel: variantSettings.updatesChannel,
    ...(easProjectId === undefined ? {} : { eas: { projectId: easProjectId } }),
    apiUrl,
    // Whether this build pins the API host's certificate (LND-245).
    isCertificatePinned: certificatePinning !== null,
    // Left out, the live endpoint is `/ws` on the API's host (env.ts).
    ...(process.env.EXPO_PUBLIC_WS_URL
      ? { wsUrl: process.env.EXPO_PUBLIC_WS_URL }
      : {}),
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
    // Crash reports (LND-116): the endpoint they are posted to and its
    // public ingest key, from the build environment. Left out, reports
    // are dropped on the phone. Expo turns a `null` into `{}`, so an unset
    // value is omitted.
    ...(process.env.CRASH_REPORT_URL?.trim()
      ? { crashReportUrl: process.env.CRASH_REPORT_URL.trim() }
      : {}),
    ...(process.env.CRASH_REPORT_KEY?.trim()
      ? { crashReportKey: process.env.CRASH_REPORT_KEY.trim() }
      : {}),
  },
});
