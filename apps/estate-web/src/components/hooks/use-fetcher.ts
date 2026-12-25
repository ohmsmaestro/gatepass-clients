import { useLayoutEffect, useRef, useState } from "react";
import type { ApiError, RequestResult } from "@/api/client/request";

interface RequestState {
  isLoading: boolean;
  error: ApiError | null;
}

/**
 * Loads data when the parameters change (page data, lists, dashboards).
 * The parameters object must contain only primitive values, because its
 * values are the effect dependencies.
 */
export function useFetcher<RequestParameters extends object, ResponseData>(
  fetchFunction: (
    parameters: RequestParameters,
  ) => Promise<RequestResult<ResponseData>>,
  parameters: RequestParameters,
  requiredKeys: (keyof RequestParameters)[] = [],
) {
  const [requestState, setRequestState] = useState<RequestState>({
    isLoading: false,
    error: null,
  });
  const [response, setResponse] = useState<ResponseData>();
  const latestRequestNumber = useRef(0);

  const makeRequest = async (): Promise<RequestResult<ResponseData>> => {
    latestRequestNumber.current += 1;
    const requestNumber = latestRequestNumber.current;
    setRequestState({ isLoading: true, error: null });

    const result = await fetchFunction({ ...parameters });

    // Ignore responses that arrive after a newer request was started.
    if (requestNumber === latestRequestNumber.current) {
      if (result[1] === null) {
        setResponse(result[0]);
      }
      setRequestState({ isLoading: false, error: result[1] });
    }
    return result;
  };

  useLayoutEffect(() => {
    const hasAllRequiredKeys = requiredKeys.every((requiredKey) =>
      Boolean(parameters[requiredKey]),
    );
    if (hasAllRequiredKeys) {
      void makeRequest();
    }
    // The parameter values are the dependencies, by design of this hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, Object.values(parameters));

  return { ...requestState, response, makeRequest };
}
