import createClient, { type Client, type Middleware } from "openapi-fetch";
import { appErrorFromResponse, appErrorFromThrown } from "./app-error";
import type { paths } from "./generated/schema";

export type GatepassApiClient = Client<paths>;

export interface GatepassApiClientOptions {
  /** API origin including the version prefix, e.g. `https://api.gatepass.ng/api/v1`. */
  baseUrl: string;
  /** Returns the current access token, or `null` when signed out. */
  getAccessToken?: () => string | null | Promise<string | null>;
  /**
   * Obtains a new access token after `AUTH_TOKEN_EXPIRED`. Concurrent
   * requests share one call. Resolve `null` when the platform rejects the
   * refresh token (the session is over); throw `AppError` on a transport
   * failure so the session is kept.
   */
  refreshAccessToken?: () => Promise<string | null>;
  /** Called when the platform says the session is over. */
  onSessionExpired?: () => void;
  /**
   * Extra headers for every request: `X-Client`, `X-App-Version`,
   * `X-App-Platform`, `X-Install-Id`, `X-Tenancy-Id`. The client itself adds
   * a fresh `X-Trace-Id` (UUID) to every request. The request is handed
   * over so a header can be left off the calls that must not carry it.
   */
  getDefaultHeaders?: (
    request: Request,
  ) => Record<string, string> | Promise<Record<string, string>>;
  /** Defaults to 15 seconds. */
  requestTimeoutMilliseconds?: number;
  /**
   * Called with the `Date` header of every answer the platform sends, so an
   * app can keep the difference between the phone's clock and the
   * platform's (offline pass times, countdowns).
   */
  onServerDate?: (serverDate: Date) => void;
  /** Injected in tests and by the guard transport (device signature, pinning). */
  fetchImplementation?: typeof fetch;
}

const DEFAULT_REQUEST_TIMEOUT_MILLISECONDS = 15_000;
/**
 * The platform's correlation header. The platform reads `X-Trace-Id` only
 * (`TraceIdFilter`): a value of letters, digits and hyphens, 8 to 64 long,
 * becomes the request's `traceId` in its logs and error envelope. It never
 * read `X-Request-Id`.
 */
const REQUEST_ID_HEADER = "X-Trace-Id";
const ACCESS_TOKEN_EXPIRED_CODE = "AUTH_TOKEN_EXPIRED";
/** Codes that mean the session is over and the user must sign in again. */
const SESSION_ENDED_CODES: ReadonlySet<string> = new Set([
  "AUTH_REQUIRED",
  "AUTH_TOKEN_EXPIRED",
  "AUTH_REFRESH_INVALID",
  "AUTH_REFRESH_REUSED",
]);

/**
 * Creates the typed client. Paths, parameters, bodies and responses come
 * from the generated `paths` type, so a breaking contract change fails
 * type-check in every app.
 *
 * ```ts
 * const { data } = await apiClient.GET("/auth/me");
 * ```
 *
 * Failed requests throw `AppError`; callers never read a raw error body.
 */
export function createGatepassApiClient(
  options: GatepassApiClientOptions,
): GatepassApiClient {
  const fetchImplementation = options.fetchImplementation ?? fetch;
  const requestTimeoutMilliseconds =
    options.requestTimeoutMilliseconds ?? DEFAULT_REQUEST_TIMEOUT_MILLISECONDS;

  let refreshInProgress: Promise<string | null> | null = null;

  function refreshAccessTokenOnce(): Promise<string | null> {
    if (!options.refreshAccessToken) {
      return Promise.resolve(null);
    }
    if (!refreshInProgress) {
      refreshInProgress = options.refreshAccessToken().finally(() => {
        refreshInProgress = null;
      });
    }
    return refreshInProgress;
  }

  async function fetchWithTimeout(request: Request): Promise<Response> {
    const abortController = new AbortController();
    let timedOut = false;
    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      abortController.abort();
    }, requestTimeoutMilliseconds);
    try {
      return await fetchImplementation(request, {
        signal: abortController.signal,
      });
    } catch (thrownValue) {
      throw appErrorFromThrown(thrownValue, {
        timedOut,
        requestId: request.headers.get(REQUEST_ID_HEADER) ?? undefined,
      });
    } finally {
      clearTimeout(timeoutHandle);
    }
  }

  function errorContextOf(request: Request, response: Response) {
    const retryAfterSeconds = Number(response.headers.get("Retry-After"));
    return {
      requestId: request.headers.get(REQUEST_ID_HEADER) ?? undefined,
      retryAfterSeconds:
        Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
          ? retryAfterSeconds
          : undefined,
    };
  }

  function reportServerDate(response: Response): void {
    if (!options.onServerDate) {
      return;
    }
    const dateHeader = response.headers.get("Date");
    const serverTime =
      dateHeader === null ? Number.NaN : Date.parse(dateHeader);
    if (!Number.isNaN(serverTime)) {
      options.onServerDate(new Date(serverTime));
    }
  }

  /**
   * A request body can be read once, so a copy is taken before the request
   * is sent; the copy is what gets replayed after a token refresh.
   */
  const replayCopies = new WeakMap<Request, Request>();

  const sessionMiddleware: Middleware = {
    async onRequest({ request }) {
      const defaultHeaders = (await options.getDefaultHeaders?.(request)) ?? {};
      for (const [headerName, headerValue] of Object.entries(defaultHeaders)) {
        if (!request.headers.has(headerName)) {
          request.headers.set(headerName, headerValue);
        }
      }
      // One id per request, logged by the platform beside its trace id.
      if (!request.headers.has(REQUEST_ID_HEADER)) {
        request.headers.set(REQUEST_ID_HEADER, createIdempotencyKey());
      }
      const accessToken = await options.getAccessToken?.();
      if (accessToken && !request.headers.has("Authorization")) {
        request.headers.set("Authorization", `Bearer ${accessToken}`);
      }
      if (options.refreshAccessToken) {
        replayCopies.set(request, request.clone());
      }
      return request;
    },

    async onResponse({ request, response }) {
      const replayCopy = replayCopies.get(request);
      replayCopies.delete(request);
      reportServerDate(response);
      if (response.ok) {
        // Nothing returned: the answer goes on unchanged. (Returning it
        // would fail on React Native, see `asStandardResponse`.)
        return undefined;
      }

      const responseError = appErrorFromResponse(
        await readJsonBody(response),
        response.status,
        errorContextOf(request, response),
      );

      // Only an expired access token is renewed. Other 401s are answers in
      // their own right (wrong password, wrong code) and must reach the
      // caller without touching the session.
      if (responseError.code === ACCESS_TOKEN_EXPIRED_CODE && replayCopy) {
        // Throws on a transport failure, which must not end the session.
        const newAccessToken = await refreshAccessTokenOnce();
        if (newAccessToken === null) {
          options.onSessionExpired?.();
          throw responseError;
        }
        replayCopy.headers.set("Authorization", `Bearer ${newAccessToken}`);
        replayCopy.headers.set(REQUEST_ID_HEADER, createIdempotencyKey());
        const retryResponse = await fetchWithTimeout(replayCopy);
        if (retryResponse.ok) {
          return asStandardResponse(retryResponse);
        }
        const retryError = appErrorFromResponse(
          await readJsonBody(retryResponse),
          retryResponse.status,
          errorContextOf(replayCopy, retryResponse),
        );
        if (SESSION_ENDED_CODES.has(retryError.code)) {
          options.onSessionExpired?.();
        }
        throw retryError;
      }

      if (SESSION_ENDED_CODES.has(responseError.code)) {
        options.onSessionExpired?.();
      }
      throw responseError;
    },
  };

  const apiClient = createClient<paths>({
    baseUrl: options.baseUrl,
    fetch: fetchWithTimeout,
  });
  apiClient.use(sessionMiddleware);
  return apiClient;
}

/** Statuses whose answer has no body; `Response` refuses one for them. */
const BODILESS_STATUSES: ReadonlySet<number> = new Set([204, 205, 304]);

/**
 * `openapi-fetch` accepts a replacement answer from a middleware only when
 * it is an instance of the global `Response`. On React Native the runtime's
 * `fetch` (Expo's) answers with its own class, which is not one, so the
 * answer of a replayed request is copied into a standard `Response` there.
 */
async function asStandardResponse(response: Response): Promise<Response> {
  if (response instanceof Response) {
    return response;
  }
  const answer = response as Response;
  const bodyText = BODILESS_STATUSES.has(answer.status)
    ? null
    : await answer.text();
  return new Response(bodyText, {
    status: answer.status,
    statusText: answer.statusText,
    headers: answer.headers,
  });
}

async function readJsonBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * A fresh `Idempotency-Key` for a state-changing request. The platform
 * accepts only a UUID (36 characters) and answers anything else with
 * `422 VALIDATION_FAILED`, so the fallback for runtimes without
 * `crypto.randomUUID` (React Native's Hermes) also builds a version 4 UUID.
 */
export function createIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const randomBytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(randomBytes);
  } else {
    for (let byteIndex = 0; byteIndex < randomBytes.length; byteIndex += 1) {
      randomBytes[byteIndex] = Math.floor(Math.random() * 256);
    }
  }
  // Version 4, variant 1 (RFC 9562 section 5.4).
  randomBytes[6] = ((randomBytes[6] ?? 0) & 0x0f) | 0x40;
  randomBytes[8] = ((randomBytes[8] ?? 0) & 0x3f) | 0x80;
  const hexadecimal = Array.from(randomBytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hexadecimal.slice(0, 8),
    hexadecimal.slice(8, 12),
    hexadecimal.slice(12, 16),
    hexadecimal.slice(16, 20),
    hexadecimal.slice(20),
  ].join("-");
}
