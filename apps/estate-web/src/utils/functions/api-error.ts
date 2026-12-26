import type { ApiError } from "@/api/client/request";

/**
 * The platform puts counters and timestamps in `details[]` under named
 * keys (`triesLeft`, `lockedUntil`, `resendAt`, `retryAfterSeconds`,
 * `rules`, `types`; contract schema `ErrorDetail`). These helpers read one
 * by name without knowing its position.
 */
function findErrorDetail(error: ApiError, detailKey: string): unknown {
  const matchingDetail = error.details?.find(
    (errorDetail) => errorDetail[detailKey] !== undefined,
  );
  return matchingDetail?.[detailKey];
}

export function readErrorNumber(
  error: ApiError,
  detailKey: string,
): number | undefined {
  const detailValue = findErrorDetail(error, detailKey);
  return typeof detailValue === "number" ? detailValue : undefined;
}

export function readErrorText(
  error: ApiError,
  detailKey: string,
): string | undefined {
  const detailValue = findErrorDetail(error, detailKey);
  return typeof detailValue === "string" ? detailValue : undefined;
}

export function readErrorTextList(
  error: ApiError,
  detailKey: string,
): string[] {
  const detailValue = findErrorDetail(error, detailKey);
  return Array.isArray(detailValue)
    ? detailValue.filter(
        (listItem): listItem is string => typeof listItem === "string",
      )
    : [];
}

/**
 * `VALIDATION_FAILED` details → Formik field errors. Each detail is
 * `{ field, issue, message? }`: `issue` is a code (`NOT_BLANK`, `PATTERN`),
 * `message` the words to show. Request field names map 1:1 to form field
 * names unless `fieldNames` renames them.
 */
/** "must not be blank" → "Must not be blank." */
function fieldMessageOf(detailMessage: string | undefined): string {
  if (!detailMessage) {
    return "This value isn’t valid.";
  }
  const sentence = `${detailMessage.charAt(0).toUpperCase()}${detailMessage.slice(1)}`;
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

export function fieldErrorsOf(
  error: ApiError,
  fieldNames: Record<string, string> = {},
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const errorDetail of error.details ?? []) {
    if (errorDetail.field) {
      const formFieldName = fieldNames[errorDetail.field] ?? errorDetail.field;
      fieldErrors[formFieldName] = fieldMessageOf(errorDetail.message);
    }
  }
  return fieldErrors;
}

const INVALID_CURSOR_ISSUE = "INVALID_CURSOR";

/**
 * Whether a list read was refused because its cursor is no longer
 * accepted: `422 VALIDATION_FAILED` with the detail
 * `{ field: "cursor", issue: "INVALID_CURSOR" }` (cursors are signed; one
 * kept across a deploy or altered is refused). The list then starts
 * again from its first page instead of showing an error.
 */
export function isInvalidCursorError(error: ApiError | null): boolean {
  return (
    error?.code === "VALIDATION_FAILED" &&
    (error.details ?? []).some(
      (errorDetail) => errorDetail.issue === INVALID_CURSOR_ISSUE,
    )
  );
}

const SECONDS_PER_MINUTE = 60;

/**
 * "Too many requests. Try again in 20 seconds." A wait of a minute or
 * more is given in minutes, rounded up: "Try again in 42 minutes."
 */
export function rateLimitMessage(error: ApiError): string {
  const retryAfterSeconds = readErrorNumber(error, "retryAfterSeconds");
  if (retryAfterSeconds === undefined) {
    return "Too many requests. Try again in a moment.";
  }
  if (retryAfterSeconds >= SECONDS_PER_MINUTE) {
    const retryAfterMinutes = Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE);
    return `Too many requests. Try again in ${retryAfterMinutes} ${retryAfterMinutes === 1 ? "minute" : "minutes"}.`;
  }
  return `Too many requests. Try again in ${retryAfterSeconds} ${retryAfterSeconds === 1 ? "second" : "seconds"}.`;
}

/** " 2 tries left." for the end of a wrong-password or wrong-code message. */
export function triesLeftSentence(error: ApiError): string {
  const triesLeft = readErrorNumber(error, "triesLeft");
  if (triesLeft === undefined) {
    return "";
  }
  return ` ${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left.`;
}
