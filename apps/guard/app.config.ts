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

/**
 * Certificate pinning (GRD-116), by the plugin the tenant and landlord
 * apps use: Android refuses any connection to the platform (HTTPS and
 * WSS) whose certificate chain holds none of the pinned keys. The pins
 * come from the build environment and the repository holds none:
 * `GATEPASS_CERTIFICATE_PINS` (the name the three apps share, with
 * `GATEPASS_CERTIFICATE_PIN_IDENTITY` and
 * `GATEPASS_CERTIFICATE_PINS_EXPIRE_ON` beside it), or `CERT_PINS`, the
 * name of guard ARCHITECTURE section 16, when the shared one is unset.
 * SPKI SHA-256 hashes in base64, comma-separated, two or more. Without
 * them the build is not pinned. A development build is never pinned: it
 * also talks to Metro and to local platforms over plain HTTP.
 */
const CERTIFICATE_PINNING_PLUGIN =
  "../../packages/mobile-shell/plugins/withCertificatePinning.cjs";

const PINS_FROM_ENVIRONMENT_MODULE =
  "../../packages/mobile-shell/plugins/certificatePinningFromEnvironment.cjs";

interface CertificatePinning {
  hosts: string[];
  pins: string[];
  identity: string;
  expiresOn?: string;
}

interface PinsModule {
  certificatePinningFromEnvironment: (
    apiUrl: string,
    environmentVariables: Record<string, string | undefined>,
  ) => CertificatePinning | null;
}

function readCertificatePinning(
  apiUrl: string,
  socketUrl: string | null,
): CertificatePinning | null {
  if (APP_VARIANT === "development") {
    return null;
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pinningModule = require(PINS_FROM_ENVIRONMENT_MODULE) as PinsModule;
  const pinning = pinningModule.certificatePinningFromEnvironment(apiUrl, {
    ...process.env,
    GATEPASS_CERTIFICATE_PINS:
      readSetting("GATEPASS_CERTIFICATE_PINS") ?? readSetting("CERT_PINS"),
  });
  if (pinning === null || socketUrl === null) {
    return pinning;
  }
  // `WS_URL` may name another host than the API: it is pinned as well.
  const socketHost = new URL(socketUrl).hostname;
  return pinning.hosts.includes(socketHost)
    ? pinning
    : { ...pinning, hosts: [...pinning.hosts, socketHost] };
}

const apiUrl = apiUrlOverride ?? variantSettings.apiUrl;
const certificatePinning = readCertificatePinning(apiUrl, wsUrl);
/** The pins this build enforces: none in development. */
const certificatePins = certificatePinning?.pins ?? [];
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
    apiUrl,
    wsUrl,
    certificatePins,
    // Whether this build pins the platform's certificate (GRD-116).
    isCertificatePinned: certificatePinning !== null,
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
