/**
 * The one place a crash is reported from (TEN-116 chooses the vendor; none
 * is installed yet). Until then the error is written to the development
 * console only: production builds log nothing, so no personal data can
 * leave the phone this way.
 */
export function reportCrash(error: unknown, componentStack?: string): void {
  if (__DEV__) {
    console.error("Unhandled render error", error, componentStack ?? "");
  }
}
