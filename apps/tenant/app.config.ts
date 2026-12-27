import type { ConfigContext, ExpoConfig } from "expo/config";
import { type ConfigPlugin, withAndroidManifest } from "expo/config-plugins";

/**
 * Build variant, set by the EAS profile (see eas.json).
 * Each variant installs side by side with its own identifier.
 */
type AppVariant = "development" | "preview" | "production";

const APP_VARIANT = (process.env.APP_VARIANT ?? "development") as AppVariant;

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
 * The oldest OS versions the app installs on: iOS 16.4 and Android 8.0
 * (API 26). TEN-101 asked for iOS 15, but Expo SDK 58 and its modules do
 * not link below iOS 16.4 (`pod install` leaves every Expo module out of a
 * 15.1 target), so 16.4 is the lowest value that builds.
 */
const IOS_DEPLOYMENT_TARGET = "16.4";
const ANDROID_MINIMUM_SDK_VERSION = 26;

/**
 * The sound of a walk-in request (TEN-113), on the Android channel
 * `gate-requests` and in the iOS push payload. The file is bundled by the
 * `expo-notifications` plugin when `GATE_REQUEST_SOUND_FILE` exists.
 * NO SOUND ASSET EXISTS YET: design has to supply
 * `assets/sounds/gate_request.wav`; until it is there the plugin entry is
 * left out (a missing file fails the native build) and both platforms
 * play the default sound.
 */
const GATE_REQUEST_SOUND_FILE = "./assets/sounds/gate_request.wav";

/**
 * Certificate pinning (TEN-117, TEN-217). The pins come from the build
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

/** The app has no Node typings; the config itself runs in Node. */
interface FileSystemModule {
  existsSync: (filePath: string) => boolean;
}

function isGateRequestSoundPresent(projectRoot: string): boolean {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fileSystem = require("node:fs") as FileSystemModule;
  return fileSystem.existsSync(
    `${projectRoot}/${GATE_REQUEST_SOUND_FILE.replace("./", "")}`,
  );
}

export default ({ config, projectRoot }: ConfigContext): ExpoConfig => {
  const hasGateRequestSound = isGateRequestSoundPresent(projectRoot);
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? variantSettings.apiUrl;
  const certificatePinning = readCertificatePinning(apiUrl);
  return {
    ...config,
    name: `Gatepass${variantSettings.nameSuffix}`,
    slug: "gatepass-tenant",
    version: APP_VERSION,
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
      deploymentTarget: IOS_DEPLOYMENT_TARGET,
      // A walk-in request breaks through Focus and the notification summary
      // (`interruption-level: time-sensitive`, TEN-113). The capability has
      // to be switched on for the App ID in the Apple developer account.
      entitlements: {
        "com.apple.developer.usernotifications.time-sensitive": true,
      },
      associatedDomains: [`applinks:${UNIVERSAL_LINK_HOST}`],
      infoPlist: {
        LSApplicationQueriesSchemes: [...QUERIED_URL_SCHEMES],
        NSAppTransportSecurity: IOS_APP_TRANSPORT_SECURITY,
        // The app uses only the encryption iOS itself provides (HTTPS).
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: applicationIdentifier,
      // No Android auto-backup or device-to-device transfer of the app's
      // data (TEN-217). `expo-secure-store` already keeps its own entries
      // out of a backup, but the MMKV stores would go: the plain `device`
      // one holds the remembered phone number, and the encrypted ones
      // would arrive on another phone without the Keystore key that opens
      // them. A restored install starts signed out, like a new one.
      allowBackup: false,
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
      [
        "expo-notifications",
        {
          // A push that names no channel lands on "Gate activity"; the app
          // creates the six channels at start (TEN-113).
          defaultChannel: "gate-activity",
          // iOS wakes the app for a data-only push (walk-in recap, expiry).
          enableBackgroundRemoteNotifications: true,
          ...(hasGateRequestSound ? { sounds: [GATE_REQUEST_SOUND_FILE] } : {}),
        },
      ],
      "expo-web-browser",
      // Uploads the offline pass queue while the app is closed (TEN-153).
      "expo-background-task",
      [
        "expo-build-properties",
        {
          android: {
            minSdkVersion: ANDROID_MINIMUM_SDK_VERSION,
            // Plain HTTP only in a development build, which talks to Metro
            // and to a local platform (`http://10.0.2.2:8080` from an
            // emulator). Preview and production stay HTTPS-only.
            usesCleartextTraffic: APP_VARIANT === "development",
          },
        },
      ],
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
      updatesChannel: variantSettings.updatesChannel,
      ...(easProjectId === undefined
        ? {}
        : { eas: { projectId: easProjectId } }),
      // Whether the walk-in sound file is in this build (TEN-113).
      hasGateRequestSound,
      apiUrl,
      // Whether this build pins the API host's certificate (TEN-217).
      isCertificatePinned: certificatePinning !== null,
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
  };
};
