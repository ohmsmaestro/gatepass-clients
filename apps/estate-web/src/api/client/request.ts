import { AxiosError, type AxiosResponse } from "axios";
import type { ApiErrorDetail, ApiErrorEnvelope } from "@/api/interfaces/common";

export interface ApiError {
  message: string;
  status?: number;
  code?: string;
  traceId?: string;
  details?: ApiErrorDetail[];
}

export type RequestResult<ResponseData> =
  [ResponseData, null] | [null, ApiError];

const NETWORK_ERROR_MESSAGE = "Please check your network and try again.";

/**
 * Codes the console gives to failures the platform never answered, so
 * callers can tell them apart the way they tell platform codes apart.
 */
export const NETWORK_OFFLINE_CODE = "NETWORK_OFFLINE";
export const NETWORK_TIMEOUT_CODE = "NETWORK_TIMEOUT";
export const NETWORK_ERROR_CODE = "NETWORK_ERROR";
/** The caller cancelled the request (a newer read replaced it). */
export const REQUEST_ABORTED_CODE = "REQUEST_ABORTED";

const TRACE_ID_HEADER_NAME = "x-trace-id";

/** A failure that never reached the platform or was never answered. */
export function isNetworkFailure(error: ApiError | null): boolean {
  return (
    error?.code === NETWORK_OFFLINE_CODE ||
    error?.code === NETWORK_TIMEOUT_CODE ||
    error?.code === NETWORK_ERROR_CODE
  );
}

function traceIdOf(headers: unknown): string | undefined {
  if (typeof headers !== "object" || headers === null) {
    return undefined;
  }
  const readHeader = (headers as { get?: (name: string) => unknown }).get;
  const headerValue =
    typeof readHeader === "function"
      ? readHeader.call(headers, TRACE_ID_HEADER_NAME)
      : (headers as Record<string, unknown>)[TRACE_ID_HEADER_NAME];
  return typeof headerValue === "string" ? headerValue : undefined;
}

/** No response: offline, timed out, cancelled or unreachable. */
function unansweredRequestError(error: AxiosError): ApiError {
  // The trace id this client sent, so support can look for the request.
  const traceId = traceIdOf(error.config?.headers);
  if (error.code === AxiosError.ERR_CANCELED) {
    return { message: "", code: REQUEST_ABORTED_CODE, traceId };
  }
  if (
    error.code === AxiosError.ECONNABORTED ||
    error.code === AxiosError.ETIMEDOUT
  ) {
    return {
      message: NETWORK_ERROR_MESSAGE,
      code: NETWORK_TIMEOUT_CODE,
      traceId,
    };
  }
  return {
    message: NETWORK_ERROR_MESSAGE,
    code: navigator.onLine ? NETWORK_ERROR_CODE : NETWORK_OFFLINE_CODE,
    traceId,
  };
}
const UNEXPECTED_ERROR_MESSAGE = "Something went wrong.";

export async function handleRequest<ResponseData>(
  sendRequest: () => Promise<AxiosResponse<ResponseData>>,
): Promise<RequestResult<ResponseData>> {
  try {
    const response = await sendRequest();
    return [response.data, null];
  } catch (error) {
    const apiError = normalizeApiError(error);
    if (import.meta.env.DEV && apiError.code !== REQUEST_ABORTED_CODE) {
      console.error("Request failed", error);
    }
    return [null, apiError];
  }
}

/**
 * The only place that knows the platform's error envelope:
 * `{ error: { code, message, details[], traceId } }`.
 * Components rely on `error.message` and switch on `error.code`.
 */
function normalizeApiError(error: unknown): ApiError {
  if (!(error instanceof AxiosError)) {
    return { message: UNEXPECTED_ERROR_MESSAGE };
  }

  if (!error.response) {
    return unansweredRequestError(error);
  }

  const errorBody = (
    error.response.data as Partial<ApiErrorEnvelope> | undefined
  )?.error;

  return {
    message: errorBody?.message ?? UNEXPECTED_ERROR_MESSAGE,
    status: error.response.status,
    code: errorBody?.code,
    traceId: errorBody?.traceId ?? traceIdOf(error.response.headers),
    details: errorBody?.details,
  };
}
