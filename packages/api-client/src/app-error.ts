import type { components } from "./generated/schema";

export type ApiErrorEnvelope = components["schemas"]["Error"];
export type ApiErrorDetail = components["schemas"]["ErrorDetail"];

export const NETWORK_ERROR_CODE = "NETWORK_ERROR";
export const UNEXPECTED_ERROR_CODE = "UNEXPECTED_ERROR";

const NETWORK_ERROR_MESSAGE = "Please check your network and try again.";
const UNEXPECTED_ERROR_MESSAGE = "Something went wrong.";

interface AppErrorInput {
  code: string;
  message: string;
  status?: number;
  traceId?: string;
  details?: ApiErrorDetail[];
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

  constructor(input: AppErrorInput) {
    super(input.message, { cause: input.cause });
    this.name = "AppError";
    this.code = input.code;
    this.status = input.status;
    this.traceId = input.traceId;
    this.details = input.details ?? [];
  }

  get isNetworkError(): boolean {
    return this.code === NETWORK_ERROR_CODE;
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

/** Maps an error response body to an `AppError`. */
export function appErrorFromResponse(body: unknown, status: number): AppError {
  if (isErrorEnvelope(body)) {
    return new AppError({
      code: body.error.code,
      message: body.error.message,
      status,
      traceId: body.error.traceId,
      details: normalizeDetails(body.error.details),
    });
  }
  return new AppError({
    code: UNEXPECTED_ERROR_CODE,
    message: UNEXPECTED_ERROR_MESSAGE,
    status,
  });
}

/** Maps a thrown value (fetch failure, timeout, abort) to an `AppError`. */
export function appErrorFromThrown(thrownValue: unknown): AppError {
  if (thrownValue instanceof AppError) {
    return thrownValue;
  }
  return new AppError({
    code: NETWORK_ERROR_CODE,
    message: NETWORK_ERROR_MESSAGE,
    cause: thrownValue,
  });
}
