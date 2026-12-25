import Constants from "expo-constants";

/** Typed runtime configuration, set per build variant in app.config.ts. */
interface RuntimeEnvironment {
  appVariant: "development" | "preview" | "production";
  apiUrl: string;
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
  appVersion: Constants.expoConfig?.version ?? "0.0.0",
  designPreview:
    appVariant === "development" && expoExtra.designPreview === true,
};
