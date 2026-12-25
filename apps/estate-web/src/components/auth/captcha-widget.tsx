import { useEffect, useRef } from "react";

/**
 * Human check for `POST /public/estate-requests` (Cloudflare Turnstile, the
 * platform's recommended provider). The script is loaded only when
 * `VITE_CAPTCHA_SITE_KEY` is set; without it the widget draws nothing and
 * the request carries an empty token, which the platform's mock accepts.
 */
const CAPTCHA_SITE_KEY = import.meta.env.VITE_CAPTCHA_SITE_KEY ?? "";
const CAPTCHA_SCRIPT_ID = "gatepass-captcha-script";
const CAPTCHA_SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export const IS_CAPTCHA_CONFIGURED = CAPTCHA_SITE_KEY !== "";

interface TurnstileRenderOptions {
  sitekey: string;
  appearance: "always" | "execute" | "interaction-only";
  callback: (captchaToken: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let captchaScriptLoading: Promise<void> | null = null;

function loadCaptchaScript(): Promise<void> {
  if (window.turnstile) {
    return Promise.resolve();
  }
  if (!captchaScriptLoading) {
    captchaScriptLoading = new Promise<void>((resolve, reject) => {
      const scriptElement = document.createElement("script");
      scriptElement.id = CAPTCHA_SCRIPT_ID;
      scriptElement.src = CAPTCHA_SCRIPT_URL;
      scriptElement.async = true;
      scriptElement.onload = () => resolve();
      scriptElement.onerror = () => {
        captchaScriptLoading = null;
        scriptElement.remove();
        reject(new Error("The human check could not be loaded."));
      };
      document.head.appendChild(scriptElement);
    });
  }
  return captchaScriptLoading;
}

interface CaptchaWidgetProps {
  /** The token to send, or an empty string while there is none. */
  onTokenChange: (captchaToken: string) => void;
}

/**
 * Shows a challenge only when the provider asks for one. A token works
 * once: remount the widget (change its `key`) after a failed request.
 */
const CaptchaWidget = ({ onTokenChange }: CaptchaWidgetProps) => {
  const containerReference = useRef<HTMLDivElement>(null);
  const tokenChangeHandler = useRef(onTokenChange);
  tokenChangeHandler.current = onTokenChange;

  useEffect(() => {
    if (!IS_CAPTCHA_CONFIGURED) {
      return undefined;
    }
    let widgetId: string | null = null;
    let isUnmounted = false;

    loadCaptchaScript()
      .then(() => {
        if (isUnmounted || !containerReference.current || !window.turnstile) {
          return;
        }
        widgetId = window.turnstile.render(containerReference.current, {
          sitekey: CAPTCHA_SITE_KEY,
          appearance: "interaction-only",
          callback: (captchaToken) => tokenChangeHandler.current(captchaToken),
          "expired-callback": () => tokenChangeHandler.current(""),
          "error-callback": () => tokenChangeHandler.current(""),
        });
      })
      .catch(() => tokenChangeHandler.current(""));

    return () => {
      isUnmounted = true;
      if (widgetId !== null) {
        window.turnstile?.remove(widgetId);
      }
    };
  }, []);

  if (!IS_CAPTCHA_CONFIGURED) {
    return null;
  }

  return <div ref={containerReference} />;
};

export default CaptchaWidget;
