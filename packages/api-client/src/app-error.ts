import type { components } from "./generated/schema";

export type ApiErrorEnvelope = components["schemas"]["Error"];
export type ApiErrorDetail = components["schemas"]["ErrorDetail"];

/** The request never reached the platform: no connection, DNS or TLS failure. */
export const NETWORK_OFFLINE_CODE = "NETWORK_OFFLINE";
/** The platform did not answer within the request timeout. */
export const NETWORK_TIMEOUT_CODE = "NETWORK_TIMEOUT";
/**
 * The undivided transport failure of earlier builds. Code that builds its
 * own transport error (uploads, the guard transport) may still use it;
 * `isNetworkError` is true for all three.
 */
export const NETWORK_ERROR_CODE = "NETWORK_ERROR";
export const UNEXPECTED_ERROR_CODE = "UNEXPECTED_ERROR";

const TRANSPORT_FAILURE_CODES: ReadonlySet<string> = new Set([
  NETWORK_OFFLINE_CODE,
  NETWORK_TIMEOUT_CODE,
  NETWORK_ERROR_CODE,
]);

const NETWORK_OFFLINE_MESSAGE = "Please check your network and try again.";
const NETWORK_TIMEOUT_MESSAGE = "That took too long. Please try again.";
const UNEXPECTED_ERROR_MESSAGE = "Something went wrong.";

interface AppErrorInput {
  code: string;
  message: string;
  status?: number;
  traceId?: string;
  details?: ApiErrorDetail[];
  /** The `X-Trace-Id` the client sent, for support and crash reports. */
  requestId?: string;
  cause?: unknown;
}

/**
 * The single error type the mobile apps handle. It is built from the
 * platform envelope `{ error: { code, message, details, traceId } }`;
 * screens switch on `code` and show `message`.
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number | undefined;
  readonly traceId: string | undefined;
  readonly details: ApiErrorDetail[];
  readonly requestId: string | undefined;

  constructor(input: AppErrorInput) {
    super(input.message, { cause: input.cause });
    this.name = "AppError";
    this.code = input.code;
    this.status = input.status;
    this.traceId = input.traceId;
    this.details = input.details ?? [];
    this.requestId = input.requestId;
  }

  /** No answer from the platform: offline or timed out. */
  get isNetworkError(): boolean {
    return TRANSPORT_FAILURE_CODES.has(this.code);
  }

  get isTimeout(): boolean {
    return this.code === NETWORK_TIMEOUT_CODE;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  /**
   * Reads a named value the platform attaches to an error: `triesLeft`,
   * `lockedUntil`, `resendAt`, `retryAfterSeconds`, `rules` or `types`
   * (contract schema `ErrorDetail`). The envelope carries `details` as a
   * list; the first entry that has the name wins.
   */
  detail(detailName: string): unknown {
    for (const errorDetail of this.details) {
      if (detailName in errorDetail) {
        return errorDetail[detailName];
      }
    }
    return undefined;
  }

  /** `detail()` narrowed to a number, e.g. `triesLeft`. */
  numberDetail(detailName: string): number | undefined {
    const detailValue = this.detail(detailName);
    return typeof detailValue === "number" ? detailValue : undefined;
  }

  /** `detail()` narrowed to text, e.g. `lockedUntil`. */
  textDetail(detailName: string): string | undefined {
    const detailValue = this.detail(detailName);
    return typeof detailValue === "string" ? detailValue : undefined;
  }

  /** `detail()` narrowed to a list of names, e.g. `rules`. */
  textListDetail(detailName: string): string[] {
    const detailValue = this.detail(detailName);
    return Array.isArray(detailValue)
      ? detailValue.filter(
          (listItem): listItem is string => typeof listItem === "string",
        )
      : [];
  }

  /**
   * The `issue` code a `VALIDATION_FAILED` answer gives for one request
   * field (`NOT_BLANK`, `PATTERN`, `EXPIRED`, …), if the field is listed.
   */
  fieldIssue(fieldName: string): string | undefined {
    if (this.code !== "VALIDATION_FAILED") {
      return undefined;
    }
    return this.details.find((errorDetail) => errorDetail.field === fieldName)
      ?.issue;
  }

  /**
   * The sentence a `VALIDATION_FAILED` answer gives for one request field,
   * written to be shown under that field, if the field is listed.
   */
  fieldMessage(fieldName: string): string | undefined {
    if (this.code !== "VALIDATION_FAILED") {
      return undefined;
    }
    const message = this.details.find(
      (errorDetail) => errorDetail.field === fieldName,
    )?.message;
    return typeof message === "string" && message.length > 0
      ? message
      : undefined;
  }
}

/**
 * The platform refused a list cursor: `422 VALIDATION_FAILED` with the
 * issue `INVALID_CURSOR` on the field `cursor`. Cursors are signed, so one
 * that was kept across a change of the signing key, or was damaged, is no
 * longer taken. Nothing is wrong with the list itself: the caller starts
 * it again from the first page.
 */
export function isInvalidCursorError(error: unknown): boolean {
  return (
    error instanceof AppError &&
    error.code === "VALIDATION_FAILED" &&
    error.details.some((errorDetail) => errorDetail.issue === "INVALID_CURSOR")
  );
}

function isErrorEnvelope(body: unknown): body is ApiErrorEnvelope {
  if (typeof body !== "object" || body === null || !("error" in body)) {
    return false;
  }
  const errorBody = (body as { error: unknown }).error;
  return (
    typeof errorBody === "object" &&
    errorBody !== null &&
    typeof (errorBody as { code?: unknown }).code === "string" &&
    typeof (errorBody as { message?: unknown }).message === "string"
  );
}

/** `details` is always a list of objects; anything else reads as empty. */
function normalizeDetails(details: unknown): ApiErrorDetail[] {
  if (!Array.isArray(details)) {
    return [];
  }
  return details.filter(
    (errorDetail): errorDetail is ApiErrorDetail =>
      typeof errorDetail === "object" && errorDetail !== null,
  );
}

/** What the response headers add to the error envelope. */
export interface ResponseErrorContext {
  /** The `X-Trace-Id` the client sent. */
  requestId?: string;
  /** The `Retry-After` header in seconds, sent with `RATE_LIMITED`. */
  retryAfterSeconds?: number;
}

/**
 * Adds `retryAfterSeconds` from the `Retry-After` header when the envelope
 * did not carry it, so callers read one place (`numberDetail`).
 */
function withRetryAfter(
  details: ApiErrorDetail[],
  retryAfterSeconds: number | undefined,
): ApiErrorDetail[] {
  if (
    retryAfterSeconds === undefined ||
    details.some((errorDetail) => "retryAfterSeconds" in errorDetail)
  ) {
    return details;
  }
  return [...details, { retryAfterSeconds } as ApiErrorDetail];
}

/** Maps an error response body to an `AppError`. */
export function appErrorFromResponse(
  body: unknown,
  status: number,
  context: ResponseErrorContext = {},
): AppError {
  if (isErrorEnvelope(body)) {
    return new AppError({
      code: body.error.code,
      message: body.error.message,
      status,
      traceId: body.error.traceId,
      details: withRetryAfter(
        normalizeDetails(body.error.details),
        context.retryAfterSeconds,
      ),
      requestId: context.requestId,
    });
  }
  return new AppError({
    code: UNEXPECTED_ERROR_CODE,
    message: UNEXPECTED_ERROR_MESSAGE,
    status,
    requestId: context.requestId,
  });
}

/**
 * Maps a thrown value (fetch failure, timeout, abort) to an `AppError`:
 * `NETWORK_TIMEOUT` when the request timer ended it, `NETWORK_OFFLINE`
 * for every other transport failure.
 */
export function appErrorFromThrown(
  thrownValue: unknown,
  failure: { timedOut?: boolean; requestId?: string } = {},
): AppError {
  if (thrownValue instanceof AppError) {
    return thrownValue;
  }
  return new AppError(
    failure.timedOut
      ? {
          code: NETWORK_TIMEOUT_CODE,
          message: NETWORK_TIMEOUT_MESSAGE,
          requestId: failure.requestId,
          cause: thrownValue,
        }
      : {
          code: NETWORK_OFFLINE_CODE,
          message: NETWORK_OFFLINE_MESSAGE,
          requestId: failure.requestId,
          cause: thrownValue,
        },
  );
}
