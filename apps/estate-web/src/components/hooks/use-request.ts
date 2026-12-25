import { useState } from "react";
import type { ApiError, RequestResult } from "@/api/client/request";

interface RequestState {
  isLoading: boolean;
  error: ApiError | null;
}

/** Imperative calls: submit, verify, open details, delete. */
export function useRequest<RequestPayload, ResponseData>(
  requestFunction: (
    payload: RequestPayload,
  ) => Promise<RequestResult<ResponseData>>,
  initialResponse?: ResponseData,
) {
  const [requestState, setRequestState] = useState<RequestState>({
    isLoading: false,
    error: null,
  });
  const [response, setResponse] = useState<ResponseData | undefined>(
    initialResponse,
  );

  const makeRequest = async (
    payload: RequestPayload,
  ): Promise<RequestResult<ResponseData>> => {
    setRequestState({ isLoading: true, error: null });
    const result = await requestFunction(payload);
    if (result[1] === null) {
      setResponse(result[0]);
    }
    setRequestState({ isLoading: false, error: result[1] });
    return result;
  };

  return { ...requestState, response, makeRequest };
}
