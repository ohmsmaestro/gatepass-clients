import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { withAbortSignal } from "@/api/client";
import type { ApiError, RequestResult } from "@/api/client/request";
import CacheContext, { type CacheTag } from "@/context/cache-context";

interface RequestState {
  isLoading: boolean;
  error: ApiError | null;
}

export interface FetcherOptions {
  /**
   * Opts the fetcher into the tagged cache (`CacheContext`): what it read
   * last for these parameters is shown at once when the page opens again,
   * then read again. A name that is unique among fetchers, e.g.
   * `"incidents"`; the estate and the parameters complete the key.
   */
  cacheKey?: string;
  /**
   * What the data shows (`["incidents"]`, `["incident:<id>"]`): the
   * fetcher re-runs when one of them is invalidated, and when the tab is
   * shown again after more than 60 s hidden. Declare the list outside the
   * component, or memoise it.
   */
  tags?: readonly CacheTag[];
  /**
   * How long a cached answer is used without reading again, in
   * milliseconds. Zero (the default) always reads again.
   */
  staleAfter?: number;
  /** When false nothing is requested. Defaults to true. */
  enabled?: boolean;
}

const NO_TAGS: readonly CacheTag[] = [];

/**
 * Loads data when the parameters change (page data, lists, dashboards).
 * The parameters object must contain only primitive values, because its
 * values are the effect dependencies.
 *
 * A request that a newer one replaces is cancelled, and so is the one in
 * flight when the component unmounts; its late answer is never shown.
 * With `options.cacheKey` and `options.tags` the fetcher reads and writes
 * the tagged cache (EST-012).
 */
export function useFetcher<RequestParameters extends object, ResponseData>(
  fetchFunction: (
    parameters: RequestParameters,
  ) => Promise<RequestResult<ResponseData>>,
  parameters: RequestParameters,
  requiredKeys: (keyof RequestParameters)[] = [],
  options: FetcherOptions = {},
) {
  const { cacheKey, tags = NO_TAGS, staleAfter = 0, enabled = true } = options;
  const cache = CacheContext.useContainer();
  const entryKey = cacheKey ? cache.keyFor(cacheKey, parameters) : null;

  const [requestState, setRequestState] = useState<RequestState>({
    isLoading: false,
    error: null,
  });
  const [response, setResponse] = useState<ResponseData | undefined>(() =>
    entryKey
      ? (cache.read(entryKey)?.data as ResponseData | undefined)
      : undefined,
  );
  const latestRequestNumber = useRef(0);
  const abortController = useRef<AbortController | null>(null);

  const hasAllRequiredKeys = requiredKeys.every((requiredKey) =>
    Boolean(parameters[requiredKey]),
  );
  const canRequest = enabled && hasAllRequiredKeys;

  const makeRequest = async (): Promise<RequestResult<ResponseData>> => {
    latestRequestNumber.current += 1;
    const requestNumber = latestRequestNumber.current;
    // The request this one replaces is cancelled, not just ignored.
    abortController.current?.abort();
    const requestController = new AbortController();
    abortController.current = requestController;
    setRequestState({ isLoading: true, error: null });

    const result = await withAbortSignal(requestController.signal, () =>
      fetchFunction({ ...parameters }),
    );

    // Ignore responses that arrive after a newer request was started.
    if (requestNumber === latestRequestNumber.current) {
      if (result[1] === null) {
        setResponse(result[0]);
        if (entryKey) {
          cache.write(entryKey, result[0], tags);
        }
      }
      setRequestState({ isLoading: false, error: result[1] });
    }
    return result;
  };
  const latestMakeRequest = useRef(makeRequest);
  latestMakeRequest.current = makeRequest;
  const canRequestReference = useRef(canRequest);
  canRequestReference.current = canRequest;

  useLayoutEffect(() => {
    if (!canRequest) {
      return;
    }
    const cachedEntry = entryKey ? cache.read(entryKey) : undefined;
    if (cachedEntry) {
      // Stale-while-revalidate: what was read last shows at once.
      setResponse(cachedEntry.data as ResponseData);
      const isFresh =
        !cachedEntry.isStale && Date.now() - cachedEntry.fetchedAt < staleAfter;
      if (isFresh) {
        return;
      }
    }
    void makeRequest();
    // The parameter values are the dependencies, by design of this hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...Object.values(parameters), enabled]);

  // Re-run on `invalidate(...tags)` and after a long time hidden.
  const tagsKey = tags.join("|");
  useEffect(() => {
    if (tagsKey === "") {
      return undefined;
    }
    return cache.subscribe(tagsKey.split("|"), () => {
      if (canRequestReference.current) {
        void latestMakeRequest.current();
      }
    });
  }, [cache, tagsKey]);

  // Leaving the page cancels what it was still reading.
  useEffect(
    () => () => {
      latestRequestNumber.current += 1;
      abortController.current?.abort();
    },
    [],
  );

  return {
    ...requestState,
    /** Reading again while the answer before it is still on screen. */
    isRefreshing: requestState.isLoading && response !== undefined,
    response,
    makeRequest,
  };
}
