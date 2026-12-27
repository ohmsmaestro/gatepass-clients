import Constants from "expo-constants";

/**
 * Typed runtime configuration, set per build variant in app.config.ts
 * (guard ARCHITECTURE section 16). Compiled in: there is no runtime switch.
 */
interface RuntimeEnvironment {
  appVariant: "development" | "preview" | "production";
  /** `API_BASE_URL` */
  apiUrl: string;
  /** `WS_URL`; `null` = derive it from the API host. */
  wsUrl: string | null;
  /**
   * `GATEPASS_CERTIFICATE_PINS` / `CERT_PINS`: the SPKI SHA-256 pins this
   * build enforces for the platform's certificate, through Android's
   * network security configuration (GRD-116). Empty in development.
   */
  certificatePins: readonly string[];
  /** `USE_MOCK`: the API URL points at the contract mock. Development only. */
  useMock: boolean;
  /** `SIMULATE_SCAN`: 74 offers "Simulate a scan". Never in production. */
  simulateScan: boolean;
  /** `KIOSK_ENFORCED`: read by the kiosk module once it exists (GRD-125). */
  kioskEnforced: "off" | "warn" | "on";
  /** `SENTRY_DSN`; `null` = crash reports stay on the phone. */
  sentryDsn: string | null;
  /** `SENTRY_ENV` */
  sentryEnvironment: string;
  /** `SOS_SMS_ENABLED`: read by the SMS fallback once it exists (GRD-168). */
  sosSmsEnabled: boolean;
  appVersion: string;
  /**
   * Development switch. When on, the setup, sign-in and shift stacks are
   * mounted at once and a "Routes" button lists all routes, so routes that
   * are not built yet stay reachable. Off, the stacks are gated on enrolment
   * and the guard session as in production. Never on outside `development`.
   */
  designPreview: boolean;
}

const expoExtra = (Constants.expoConfig?.extra ?? {}) as Partial<
  Omit<RuntimeEnvironment, "appVersion">
>;

const appVariant = expoExtra.appVariant ?? "development";

export const environment: RuntimeEnvironment = {
  appVariant,
  apiUrl: expoExtra.apiUrl ?? "https://api.dev.gatepass.ng/api/v1",
  wsUrl: typeof expoExtra.wsUrl === "string" ? expoExtra.wsUrl : null,
  certificatePins: expoExtra.certificatePins ?? [],
  useMock: appVariant === "development" && expoExtra.useMock === true,
  simulateScan: appVariant !== "production" && expoExtra.simulateScan === true,
  kioskEnforced: expoExtra.kioskEnforced ?? "off",
  sentryDsn:
    typeof expoExtra.sentryDsn === "string" ? expoExtra.sentryDsn : null,
  sentryEnvironment: expoExtra.sentryEnvironment ?? "dev",
  sosSmsEnabled: expoExtra.sosSmsEnabled === true,
  appVersion: Constants.expoConfig?.version ?? "0.0.0",
  designPreview:
    appVariant === "development" && expoExtra.designPreview === true,
};
