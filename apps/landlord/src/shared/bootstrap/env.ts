import Constants from "expo-constants";
import { Platform } from "react-native";

/** Typed runtime configuration, set per build variant in app.config.ts. */
interface RuntimeEnvironment {
  appVariant: "development" | "preview" | "production";
  /**
   * The platform the build talks to (ARCHITECTURE section 13). `mock` is
   * the contract's mock server, for building screens before an endpoint
   * exists; it has no live connection.
   */
  appEnvironment: "mock" | "dev" | "staging" | "production";
  apiUrl: string;
  /** STOMP over WebSocket endpoint of the platform (`wss://…/ws`). */
  wsUrl: string;
  /** Public website: invite links and legal pages. */
  publicWebUrl: string;
  /** Deep link into the tenant app (ADR-01: separate binaries for now). */
  tenantAppUrl: string;
  /** The tenant app's store page, opened when the app is not installed. */
  tenantAppStoreUrl: string;
  /** The estate web console, opened in the browser from 133. */
  estateConsoleUrl: string;
  /**
   * Development switch. When on, every navigator group is mounted at once
   * and a "Routes" button lists all routes, so routes that are not built
   * yet (and those behind sign-in) stay reachable. Off, the navigators are
   * gated on the session as in production. Never on outside `development`.
   */
  designPreview: boolean;
  /**
   * "Landlord desk" on 146 opens the in-app support chat; off, it opens
   * WhatsApp to `supportWhatsApp` with the same text.
   */
  supportChat: boolean;
  /** Support line (E.164) for "Call us" when `GET /landlord/help` gave none. */
  supportPhone: string;
  /** Support WhatsApp number (E.164), used while `supportChat` is off. */
  supportWhatsApp: string;
  /**
   * Where crash reports are posted (LND-116, `CRASH_REPORT_URL`). Unset,
   * reports are dropped on the phone.
   */
  crashReportUrl: string | undefined;
  /** The public ingest key sent with a crash report (`CRASH_REPORT_KEY`). */
  crashReportKey: string | undefined;
}

const expoExtra = (Constants.expoConfig?.extra ??
  {}) as Partial<RuntimeEnvironment>;

const appVariant = expoExtra.appVariant ?? "development";
const apiUrl = expoExtra.apiUrl ?? "https://api.dev.gatepass.ng/api/v1";

/**
 * The live endpoint sits beside the API on the same host:
 * `https://api.gatepass.ng/api/v1` → `wss://api.gatepass.ng/ws`.
 */
function webSocketUrlFor(apiBaseUrl: string): string {
  const origin = /^(https?):\/\/([^/]+)/.exec(apiBaseUrl);
  if (origin === null) {
    return apiBaseUrl;
  }
  return `${origin[1] === "https" ? "wss" : "ws"}://${origin[2]}/ws`;
}

export const environment: RuntimeEnvironment = {
  appVariant,
  appEnvironment:
    expoExtra.appEnvironment ??
    (appVariant === "production"
      ? "production"
      : appVariant === "preview"
        ? "staging"
        : "dev"),
  apiUrl,
  wsUrl: expoExtra.wsUrl ?? webSocketUrlFor(apiUrl),
  publicWebUrl: expoExtra.publicWebUrl ?? "https://gatepass.ng",
  tenantAppUrl: expoExtra.tenantAppUrl ?? "gatepass://",
  tenantAppStoreUrl:
    expoExtra.tenantAppStoreUrl ??
    Platform.select({
      ios: "https://apps.apple.com/app/gatepass",
      default:
        "https://play.google.com/store/apps/details?id=ng.gatepass.tenant",
    }),
  estateConsoleUrl: expoExtra.estateConsoleUrl ?? "https://console.gatepass.ng",
  designPreview:
    appVariant === "development" && expoExtra.designPreview === true,
  supportChat: expoExtra.supportChat ?? true,
  supportPhone: expoExtra.supportPhone ?? "+2347000428372",
  supportWhatsApp: expoExtra.supportWhatsApp ?? "+2347000428372",
  crashReportUrl: expoExtra.crashReportUrl,
  crashReportKey: expoExtra.crashReportKey,
};
