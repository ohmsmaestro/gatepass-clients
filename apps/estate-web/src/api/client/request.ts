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
const UNEXPECTED_ERROR_MESSAGE = "Something went wrong.";

export async function handleRequest<ResponseData>(
  sendRequest: () => Promise<AxiosResponse<ResponseData>>,
): Promise<RequestResult<ResponseData>> {
  try {
    const response = await sendRequest();
    return [response.data, null];
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error("Request failed", error);
    }
    return [null, normalizeApiError(error)];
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
    return { message: NETWORK_ERROR_MESSAGE };
  }

  const errorBody = (
    error.response.data as Partial<ApiErrorEnvelope> | undefined
  )?.error;

  return {
    message: errorBody?.message ?? UNEXPECTED_ERROR_MESSAGE,
    status: error.response.status,
    code: errorBody?.code,
    traceId: errorBody?.traceId,
    details: errorBody?.details,
  };
}
