import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Build variant, set by the EAS profile (see eas.json).
 * Each variant installs side by side with its own identifier.
 */
type AppVariant = "development" | "preview" | "production";

/** Whether the phone must be a managed kiosk: `off`, a warning on 70, or required. */
type KioskEnforcement = "off" | "warn" | "on";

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

const BASE_IDENTIFIER = "ng.gatepass.guard";

/**
 * The settings of guard ARCHITECTURE section 16, per environment. They are
 * compiled in here from EAS environment variables; a production build has
 * no runtime switch.
 */
interface VariantSettings {
  nameSuffix: string;
  identifierSuffix: string;
  /** `API_BASE_URL` */
  apiUrl: string;
  /** `WS_URL` */
  wsUrl: string;
  /** `USE_MOCK` can be chosen (the Prism mock of PLT-107). */
  isMockSelectable: boolean;
  /** `SIMULATE_SCAN` */
  simulateScan: boolean;
  /** `KIOSK_ENFORCED` */
  kioskEnforced: KioskEnforcement;
  /** `SENTRY_ENV` */
  sentryEnvironment: string;
  /** `SOS_SMS_ENABLED`: off where there is no SIM (emulators). */
  sosSmsEnabled: boolean;
  /** The `expo-updates` channel of this build (section 17). */
  updatesChannel: string;
}

const VARIANT_SETTINGS: Record<AppVariant, VariantSettings> = {
  development: {
    nameSuffix: " (Dev)",
    identifierSuffix: ".dev",
    apiUrl: "https://api.dev.gatepass.ng/api/v1",
    wsUrl: "wss://api.dev.gatepass.ng/ws",
    isMockSelectable: true,
    simulateScan: true,
    kioskEnforced: "off",
    sentryEnvironment: "dev",
    sosSmsEnabled: false,
    updatesChannel: "development",
  },
  preview: {
    nameSuffix: " (Staging)",
    identifierSuffix: ".staging",
    apiUrl: "https://api.staging.gatepass.ng/api/v1",
    wsUrl: "wss://api.staging.gatepass.ng/ws",
    isMockSelectable: false,
    simulateScan: true,
    kioskEnforced: "warn",
    sentryEnvironment: "staging",
    sosSmsEnabled: true,
    updatesChannel: "preview",
  },
  production: {
    nameSuffix: "",
    identifierSuffix: "",
    apiUrl: "https://api.gatepass.ng/api/v1",
    wsUrl: "wss://api.gatepass.ng/ws",
    isMockSelectable: false,
    simulateScan: false,
    kioskEnforced: "on",
    sentryEnvironment: "production",
    sosSmsEnabled: true,
    updatesChannel: "production",
  },
};

const variantSettings = VARIANT_SETTINGS[APP_VARIANT];
const applicationIdentifier = `${BASE_IDENTIFIER}${variantSettings.identifierSuffix}`;

/** An environment variable that is set and not blank. */
function readSetting(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function readFlag(name: string, fallback: boolean): boolean {
  const value = readSetting(name)?.toLowerCase();
  if (value === undefined) {
    return fallback;
  }
  return value === "true" || value === "on" || value === "1";
}

function readKioskEnforcement(fallback: KioskEnforcement): KioskEnforcement {
  const value = readSetting("KIOSK_ENFORCED")?.toLowerCase();
  return value === "off" || value === "warn" || value === "on"
    ? value
    : fallback;
}

// `EXPO_PUBLIC_API_URL` is the older name of `API_BASE_URL` and still works.
const apiUrlOverride =
  readSetting("API_BASE_URL") ?? readSetting("EXPO_PUBLIC_API_URL");
// With the API pointed somewhere else and no `WS_URL`, the app derives the
// socket address from the API host.
const wsUrl =
  readSetting("WS_URL") ??
  (apiUrlOverride === undefined ? variantSettings.wsUrl : null);
/** SPKI SHA-256 pins, comma-separated: none in dev, two in production. */
const certificatePins = (readSetting("CERT_PINS") ?? "")
  .split(",")
  .map((pin) => pin.trim())
  .filter((pin) => pin.length > 0);
const useMock = variantSettings.isMockSelectable && readFlag("USE_MOCK", false);
// Never outside the variants the architecture turns it on for.
const simulateScan =
  variantSettings.simulateScan && readFlag("SIMULATE_SCAN", true);

/** The EAS project that serves over-the-air updates; unset until it exists. */
const easProjectId = readSetting("EAS_PROJECT_ID");

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: `Gatepass Guard${variantSettings.nameSuffix}`,
  slug: "gatepass-guard",
  version: APP_VERSION,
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
    // `expo-brightness` declares it for the system-wide setting. The app
    // only changes its own window's brightness (verdicts, scanner dim),
    // which needs no permission.
    blockedPermissions: ["android.permission.WRITE_SETTINGS"],
  },
  // Over-the-air updates carry JavaScript only, so an update is tied to the
  // native build it was made for: the runtime version is the fingerprint of
  // the native project (guard ARCHITECTURE section 17).
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    enabled: easProjectId !== undefined,
    ...(easProjectId === undefined
      ? {}
      : { url: `https://u.expo.dev/${easProjectId}` }),
    // The app decides when: an update is fetched and applied only while no
    // guard is signed in (GRD-178; coordinator decision overriding the
    // nightly window of ADR-13), never at launch in the middle of a shift.
    checkAutomatically: "NEVER",
    fallbackToCacheTimeout: 0,
    requestHeaders: { "expo-channel-name": variantSettings.updatesChannel },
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
    "expo-updates",
  ],
  extra: {
    appVariant: APP_VARIANT,
    apiUrl: apiUrlOverride ?? variantSettings.apiUrl,
    wsUrl,
    certificatePins,
    useMock,
    simulateScan,
    kioskEnforced: readKioskEnforcement(variantSettings.kioskEnforced),
    // Left out when unset: Expo's config output turns a `null` into `{}`.
    ...(readSetting("SENTRY_DSN") === undefined
      ? {}
      : { sentryDsn: readSetting("SENTRY_DSN") }),
    sentryEnvironment:
      readSetting("SENTRY_ENV") ?? variantSettings.sentryEnvironment,
    sosSmsEnabled: readFlag("SOS_SMS_ENABLED", variantSettings.sosSmsEnabled),
    updatesChannel: variantSettings.updatesChannel,
    ...(easProjectId === undefined ? {} : { eas: { projectId: easProjectId } }),
    // Development switch: mounts every stack and the route list.
    designPreview:
      APP_VARIANT === "development" &&
      process.env.EXPO_PUBLIC_DESIGN_PREVIEW === "true",
  },
});
