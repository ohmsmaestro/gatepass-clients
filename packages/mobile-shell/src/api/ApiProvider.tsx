import {
  type GatepassApiClient,
  type GatepassApiClientOptions,
  AppError,
  createGatepassApiClient,
  isInvalidCursorError,
} from "@gatepass/api-client";
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";
import { endSessionLocally } from "../session/session-service";
import { useSessionStore } from "../session/session-store";

const ApiClientContext = createContext<GatepassApiClient | null>(null);

const MAXIMUM_QUERY_RETRIES = 2;

function createQueryClient(): QueryClient {
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError(error, query) {
        // A paged list whose cursor the platform no longer takes (signed
        // cursors: `422 VALIDATION_FAILED`, issue `INVALID_CURSOR`) starts
        // again from its first page instead of showing an error. Only a
        // list that has pages can have sent a cursor, and its first page is
        // asked for without one, so this cannot repeat.
        if (isInvalidCursorError(error) && query.state.data !== undefined) {
          void queryClient.resetQueries({
            queryKey: query.queryKey,
            exact: true,
          });
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry(failureCount, error) {
          // Retry transport failures only; an API answer is final.
          const isRetryable = error instanceof AppError && error.isNetworkError;
          return isRetryable && failureCount < MAXIMUM_QUERY_RETRIES;
        },
      },
      mutations: { retry: false },
    },
  });
  return queryClient;
}

interface ApiProviderProps {
  /** API origin with the version prefix, e.g. `https://api.gatepass.ng/api/v1`. */
  baseUrl: string;
  /** `X-Client` value: `tenant-app`, `landlord-app` or `guard-app`. */
  clientName: string;
  /**
   * Exchanges the stored refresh token for a new access token; build it
   * with `createSessionRefresher`.
   */
  refreshAccessToken?: GatepassApiClientOptions["refreshAccessToken"];
  /**
   * Extra headers per request: `X-Tenancy-Id` or `X-Landlord-Profile-Id`,
   * and the build and install headers of `readClientHeaders`. The request
   * is handed over for the calls that must not carry one of them.
   */
  getAdditionalHeaders?: (
    request: Request,
  ) => Record<string, string> | Promise<Record<string, string>>;
  /** The `Date` header of every answer, for the server clock offset. */
  onServerDate?: GatepassApiClientOptions["onServerDate"];
  children: ReactNode;
}

/**
 * Provides TanStack Query and the typed API client. The client reads the
 * access token from the session store and ends the session when a request
 * stays unauthorized after a refresh.
 */
export function ApiProvider({
  baseUrl,
  clientName,
  refreshAccessToken,
  getAdditionalHeaders,
  onServerDate,
  children,
}: ApiProviderProps) {
  const [queryClient] = useState(createQueryClient);

  const apiClient = useMemo(
    () =>
      createGatepassApiClient({
        baseUrl,
        getAccessToken: () => useSessionStore.getState().accessToken,
        refreshAccessToken,
        onSessionExpired() {
          if (useSessionStore.getState().status === "signedOut") {
            return;
          }
          void endSessionLocally({ notice: "sessionExpired" });
          queryClient.clear();
        },
        getDefaultHeaders: async (request) => ({
          "X-Client": clientName,
          ...(await getAdditionalHeaders?.(request)),
        }),
        onServerDate,
      }),
    [
      baseUrl,
      clientName,
      refreshAccessToken,
      getAdditionalHeaders,
      onServerDate,
      queryClient,
    ],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ApiClientContext.Provider value={apiClient}>
        {children}
      </ApiClientContext.Provider>
    </QueryClientProvider>
  );
}

/** The typed API client. Feature hooks call this; screens never do. */
export function useApiClient(): GatepassApiClient {
  const apiClient = useContext(ApiClientContext);
  if (apiClient === null) {
    throw new Error("useApiClient must be used inside <ApiProvider>.");
  }
  return apiClient;
}
