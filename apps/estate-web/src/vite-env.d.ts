/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Platform API origin including the version prefix, e.g. https://api.gatepass.ng/api/v1 */
  readonly VITE_API_URL: string;
  /** "true" signs in as the artboards' sample user without a backend. */
  readonly VITE_DESIGN_PREVIEW?: string;
  /** Site key of the human check on the estate registration form; unset = no widget. */
  readonly VITE_CAPTCHA_SITE_KEY?: string;
  /** Release shown on 207 · Help & support, set by the build pipeline: "1.4.0". */
  readonly VITE_APP_VERSION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
