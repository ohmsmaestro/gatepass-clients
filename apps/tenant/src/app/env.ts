import Constants from "expo-constants";

/** Typed runtime configuration, set per build variant in app.config.ts. */
interface RuntimeEnvironment {
  appVariant: "development" | "preview" | "production";
  apiUrl: string;
  /** STOMP over WebSocket endpoint of the platform (`wss://…/ws`). */
  wsUrl: string;
  /** Public website: invite links, estate registration, legal pages. */
  publicWebUrl: string;
  /** Deep links into the sister apps (ADR-01: separate binaries for now). */
  landlordAppUrl: string;
  guardAppUrl: string;
  /**
   * Development switch. When on, every navigator group is mounted at once
   * and a "Routes" button lists all routes, so routes that are not built
   * yet (and those behind sign-in) stay reachable. Off, the navigators are
   * gated on the session as in production. Never on outside `development`.
   */
  designPreview: boolean;
  /**
   * Whether the build carries the walk-in request sound (TEN-113); without
   * it the `gate-requests` channel plays the default sound.
   */
  hasGateRequestSound: boolean;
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
  apiUrl,
  wsUrl: expoExtra.wsUrl ?? webSocketUrlFor(apiUrl),
  publicWebUrl: expoExtra.publicWebUrl ?? "https://gatepass.ng",
  landlordAppUrl: expoExtra.landlordAppUrl ?? "gatepass-landlord://",
  guardAppUrl: expoExtra.guardAppUrl ?? "gatepass-guard://",
  designPreview:
    appVariant === "development" && expoExtra.designPreview === true,
  hasGateRequestSound: expoExtra.hasGateRequestSound === true,
};
