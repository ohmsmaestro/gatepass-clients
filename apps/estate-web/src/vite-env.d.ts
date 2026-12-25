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
  /** "local", "dev", "staging" or "production"; informational. */
  readonly VITE_APP_ENV?: string;
  /** Analytics provider host and key; analytics is off unless both are set. */
  readonly VITE_ANALYTICS_HOST?: string;
  readonly VITE_ANALYTICS_KEY?: string;
  /** Error tracker address; error tracking is off unless it is set. */
  readonly VITE_ERROR_DSN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
