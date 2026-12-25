/**
 * What may leave the gate use cases for the log, the metrics, the
 * analytics queue or a crash report (SYSTEM_DESIGN section 21, PRD section
 * 9). Pure.
 *
 * Telemetry is scrubbed by shape, not by a list of secrets: a value is kept
 * only when it looks like a code of this app, and everything else is
 * replaced. A PIN, a gate code, a plate and a pass token all contain
 * digits; a name contains a space or lower-case letters; none of them can
 * pass as a code.
 */
export const REDACTED = "REDACTED";

const MAXIMUM_CODE_LENGTH = 48;
/** `DEVICE_REVOKED`, `NETWORK_ERROR`, `sync.pull`: letters, `_` and `.` only. */
const CODE_PATTERN = /^[A-Za-z][A-Za-z_]*(\.[A-Za-z_]+)*$/;
/** A trace id is a UUID or a long hexadecimal string. */
const TRACE_ID_PATTERN =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,64})$/i;
const LOWEST_HTTP_STATUS = 100;
const HIGHEST_HTTP_STATUS = 599;

/** An error or event code, or `REDACTED` when the text is not one. */
export function scrubCode(code: string | null | undefined): string {
  return code !== null &&
    code !== undefined &&
    code.length <= MAXIMUM_CODE_LENGTH &&
    CODE_PATTERN.test(code)
    ? code
    : REDACTED;
}

/** The platform's `traceId`, or `null` when the text is not one. */
export function scrubTraceId(
  traceId: string | null | undefined,
): string | null {
  return traceId !== null &&
    traceId !== undefined &&
    TRACE_ID_PATTERN.test(traceId)
    ? traceId
    : null;
}

export function scrubHttpStatus(
  status: number | null | undefined,
): number | null {
  return status !== null &&
    status !== undefined &&
    Number.isInteger(status) &&
    status >= LOWEST_HTTP_STATUS &&
    status <= HIGHEST_HTTP_STATUS
    ? status
    : null;
}

export type TelemetryValue = string | number | boolean | null;

/**
 * Analytics properties: numbers and booleans pass, text must be a code
 * (`QR`, `ALLOW`, `NOT_YET_VALID`); a key that is not a plain identifier is
 * dropped with its value.
 */
export function scrubProperties(
  properties: Readonly<Record<string, TelemetryValue | undefined>>,
): Record<string, TelemetryValue> {
  const scrubbed: Record<string, TelemetryValue> = {};
  for (const [propertyName, propertyValue] of Object.entries(properties)) {
    if (propertyValue === undefined || !CODE_PATTERN.test(propertyName)) {
      continue;
    }
    if (typeof propertyValue === "string") {
      scrubbed[propertyName] = scrubCode(propertyValue);
    } else if (typeof propertyValue === "number") {
      scrubbed[propertyName] = Number.isFinite(propertyValue)
        ? propertyValue
        : null;
    } else {
      scrubbed[propertyName] = propertyValue;
    }
  }
  return scrubbed;
}
