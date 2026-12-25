import isEqual from "lodash/isEqual";
import { useRef, useState } from "react";
import type { ApiError, RequestResult } from "@/api/client/request";

interface RequestState {
  isLoading: boolean;
  error: ApiError | null;
}

/**
 * The answer given to a submit that repeats one still in flight. Its
 * message is empty: the first submit reports the outcome, the repeat has
 * nothing to add (`NotifyError` shows nothing for it).
 */
export const REQUEST_IN_PROGRESS_CODE = "REQUEST_IN_PROGRESS";

const REQUEST_IN_PROGRESS_ERROR: ApiError = {
  code: REQUEST_IN_PROGRESS_CODE,
  message: "",
};

/**
 * Imperative calls: submit, verify, open details, delete.
 *
 * Double submits are blocked (EST-012): while a call is in flight, a
 * second call with the same payload is not sent and answers
 * `[null, { code: "REQUEST_IN_PROGRESS" }]`, so a double click or Enter
 * pressed twice can never run a mutation twice. Calls with a different
 * payload (two switches toggled one after the other) still go out.
 */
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
  const payloadsInFlight = useRef<RequestPayload[]>([]);

  const makeRequest = async (
    payload: RequestPayload,
  ): Promise<RequestResult<ResponseData>> => {
    const isRepeat = payloadsInFlight.current.some((payloadInFlight) =>
      isEqual(payloadInFlight, payload),
    );
    if (isRepeat) {
      return [null, REQUEST_IN_PROGRESS_ERROR];
    }
    payloadsInFlight.current.push(payload);
    setRequestState({ isLoading: true, error: null });
    try {
      const result = await requestFunction(payload);
      if (result[1] === null) {
        setResponse(result[0]);
      }
      setRequestState({
        isLoading: payloadsInFlight.current.length > 1,
        error: result[1],
      });
      return result;
    } finally {
      payloadsInFlight.current = payloadsInFlight.current.filter(
        (payloadInFlight) => payloadInFlight !== payload,
      );
    }
  };

  return { ...requestState, response, makeRequest };
}
