import Constants from "expo-constants";

/** Typed runtime configuration, set per build variant in app.config.ts. */
interface RuntimeEnvironment {
  appVariant: "development" | "preview" | "production";
  apiUrl: string;
  /** Public website: invite links and legal pages. */
  publicWebUrl: string;
  /** Deep link into the tenant app (ADR-01: separate binaries for now). */
  tenantAppUrl: string;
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
}

const expoExtra = (Constants.expoConfig?.extra ??
  {}) as Partial<RuntimeEnvironment>;

const appVariant = expoExtra.appVariant ?? "development";

export const environment: RuntimeEnvironment = {
  appVariant,
  apiUrl: expoExtra.apiUrl ?? "https://api.dev.gatepass.ng/api/v1",
  publicWebUrl: expoExtra.publicWebUrl ?? "https://gatepass.ng",
  tenantAppUrl: expoExtra.tenantAppUrl ?? "gatepass://",
  estateConsoleUrl: expoExtra.estateConsoleUrl ?? "https://console.gatepass.ng",
  designPreview:
    appVariant === "development" && expoExtra.designPreview === true,
  supportChat: expoExtra.supportChat ?? true,
  supportPhone: expoExtra.supportPhone ?? "+2347000428372",
  supportWhatsApp: expoExtra.supportWhatsApp ?? "+2347000428372",
};
