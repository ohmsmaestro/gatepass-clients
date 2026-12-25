import Axios, {
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";
import { noteServerDate } from "@/utils/functions/dates";

export const API_URL = import.meta.env.VITE_API_URL ?? "";

/** The only value the console keeps in web storage: the active estate id. */
export const ESTATE_ID_STORAGE_KEY = "gp.estateId";

const REFRESH_TOKEN_PATH = "auth/token/refresh";
const XSRF_COOKIE_NAME = "XSRF-TOKEN";
const XSRF_HEADER_NAME = "X-XSRF-TOKEN";
const READ_TIMEOUT_MILLISECONDS = 20_000;
const WRITE_TIMEOUT_MILLISECONDS = 30_000;
const SAFE_METHODS = ["get", "head", "options"];
/**
 * The platform's correlation header. A value sent by the client is kept as
 * the request's `traceId` (letters, digits and hyphens, 8 to 64 long), so
 * a failure the user reports can be found in the platform's logs even when
 * no response came back. It is the only correlation header the platform's
 * CORS rules accept; `X-Request-Id` is not on that list.
 */
export const TRACE_ID_HEADER_NAME = "X-Trace-Id";
const ACCESS_DENIED_CODE = "ACCESS_DENIED";
const CURRENT_SESSION_PATH = "auth/me";

/**
 * `401` codes of the platform envelope answered by a silent refresh and a
 * replay (estate SYSTEM_DESIGN section 10): the access token has expired,
 * or the request carried no usable credentials.
 */
const ACCESS_TOKEN_EXPIRED_CODE = "AUTH_TOKEN_EXPIRED";
const SIGN_IN_REQUIRED_CODE = "AUTH_REQUIRED";

export interface ClientRequestOptions {
  /** Adds `X-Estate-Id`; set to false for `/auth/**` and `/public/**`. */
  isEstateScoped?: boolean;
  /** Sent as `Idempotency-Key` on a state-changing request. */
  idempotencyKey?: string;
}

type RetriableRequestConfig = InternalAxiosRequestConfig & {
  isRetryAfterRefresh?: boolean;
};

let refreshInProgress: Promise<void> | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let accessDeniedHandler: (() => void) | null = null;
let ambientAbortSignal: AbortSignal | null = null;

/**
 * Registered once by the auth context; called when the platform answers
 * `403 ACCESS_DENIED`, because the member's role may have been changed.
 */
export function setAccessDeniedHandler(handler: (() => void) | null) {
  accessDeniedHandler = handler;
}

/**
 * Runs `startRequest` so that every client created while it starts is
 * tied to `signal`: aborting the signal cancels those requests. The
 * endpoint functions create their client synchronously, so `useFetcher`
 * can cancel a superseded read without each function taking a signal.
 */
export function withAbortSignal<RequestOutcome>(
  signal: AbortSignal,
  startRequest: () => RequestOutcome,
): RequestOutcome {
  const outerSignal = ambientAbortSignal;
  ambientAbortSignal = signal;
  try {
    return startRequest();
  } finally {
    ambientAbortSignal = outerSignal;
  }
}

const TRACE_ID_BYTES = 16;

/** A UUID; random hex where the page is not a secure context (plain http). */
function newTraceId(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Array.from(crypto.getRandomValues(new Uint8Array(TRACE_ID_BYTES)))
    .map((randomByte) => randomByte.toString(16).padStart(2, "0"))
    .join("");
}

/** Registered once by the auth context; called when a refresh fails. */
export function setSessionExpiredHandler(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

/**
 * The axios factory. The console authenticates with httpOnly cookies set by
 * the platform, so no token is read or stored here: requests are sent with
 * credentials and state-changing requests echo the readable CSRF cookie.
 */
export function clientRequest(
  requestConfiguration: AxiosRequestConfig = {},
  { isEstateScoped = true, idempotencyKey }: ClientRequestOptions = {},
): AxiosInstance {
  const activeEstateId = isEstateScoped
    ? localStorage.getItem(ESTATE_ID_STORAGE_KEY)
    : null;

  const clientInstance = Axios.create({
    baseURL: API_URL,
    withCredentials: true,
    withXSRFToken: true,
    xsrfCookieName: XSRF_COOKIE_NAME,
    xsrfHeaderName: XSRF_HEADER_NAME,
    ...(ambientAbortSignal ? { signal: ambientAbortSignal } : {}),
    ...requestConfiguration,
    headers: {
      "Content-Type": "application/json",
      ...(activeEstateId ? { "X-Estate-Id": activeEstateId } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      ...requestConfiguration.headers,
    },
  });

  clientInstance.interceptors.request.use((request) => {
    if (request.timeout === undefined || request.timeout === 0) {
      const isSafeMethod = SAFE_METHODS.includes(
        (request.method ?? "get").toLowerCase(),
      );
      request.timeout = isSafeMethod
        ? READ_TIMEOUT_MILLISECONDS
        : WRITE_TIMEOUT_MILLISECONDS;
    }
    // Only the platform is told the trace id: a pre-signed file-store
    // address accepts no header it did not sign.
    if (request.baseURL === API_URL && API_URL !== "") {
      request.headers.set(TRACE_ID_HEADER_NAME, newTraceId());
    }
    return request;
  });

  clientInstance.interceptors.response.use((response) => {
    noteServerDate(response.headers.date);
    return response;
  }, handleResponseError);

  return clientInstance;
}

async function handleResponseError(error: AxiosError) {
  const failedRequest = error.config as RetriableRequestConfig | undefined;
  noteServerDate(error.response?.headers.date);

  if (
    isAccessDenied(error) &&
    !failedRequest?.url?.includes(CURRENT_SESSION_PATH)
  ) {
    accessDeniedHandler?.();
  }

  if (
    !failedRequest ||
    failedRequest.isRetryAfterRefresh ||
    !isAccessTokenExpired(error)
  ) {
    return Promise.reject(error);
  }

  failedRequest.isRetryAfterRefresh = true;

  try {
    await refreshSession();
  } catch (refreshError) {
    // Only a refused refresh ends the session. A refresh that could not be
    // sent or was not answered properly (offline, 5xx, 429) leaves the
    // session as it is, so the next request can try again.
    if (isRefreshRefused(refreshError)) {
      sessionExpiredHandler?.();
    }
    return Promise.reject(refreshError);
  }

  // The retry is outside the block above on purpose: its own failure (a
  // 404, a 403, a validation error) is the caller's to handle and says
  // nothing about the session.
  return Axios.request(failedRequest);
}

/** `401 AUTH_REFRESH_INVALID`, `401 AUTH_REFRESH_REUSED` or `403 CSRF_INVALID`. */
function isRefreshRefused(refreshError: unknown) {
  if (!Axios.isAxiosError(refreshError)) {
    return false;
  }
  const status = refreshError.response?.status;
  return status === 401 || status === 403;
}

/** `403 ACCESS_DENIED`: the role does not hold what the request needs. */
function isAccessDenied(error: AxiosError) {
  const errorBody = error.response?.data as
    { error?: { code?: string } } | undefined;
  return (
    error.response?.status === 403 &&
    errorBody?.error?.code === ACCESS_DENIED_CODE
  );
}

function isAccessTokenExpired(error: AxiosError) {
  const errorBody = error.response?.data as
    { error?: { code?: string } } | undefined;
  if (error.response?.status !== 401) {
    return false;
  }
  const errorCode = errorBody?.error?.code;
  // `AUTH_REQUIRED` is worth a refresh only while this browser holds
  // console cookies; without them the visitor is simply signed out.
  return (
    errorCode === ACCESS_TOKEN_EXPIRED_CODE ||
    (errorCode === SIGN_IN_REQUIRED_CODE && hasConsoleCookies())
  );
}

/** The CSRF cookie is the readable one of the console's session cookies. */
function hasConsoleCookies() {
  return document.cookie
    .split(";")
    .some((cookie) => cookie.trim().startsWith(`${XSRF_COOKIE_NAME}=`));
}

function refreshSession(): Promise<void> {
  // Single-flight: concurrent 401s share one refresh call. The platform
  // rotates the session cookies; the page never sees a token.
  if (!refreshInProgress) {
    refreshInProgress = Axios.post(REFRESH_TOKEN_PATH, undefined, {
      baseURL: API_URL,
      withCredentials: true,
      withXSRFToken: true,
      xsrfCookieName: XSRF_COOKIE_NAME,
      xsrfHeaderName: XSRF_HEADER_NAME,
      timeout: WRITE_TIMEOUT_MILLISECONDS,
      headers: API_URL ? { [TRACE_ID_HEADER_NAME]: newTraceId() } : {},
    })
      .then(() => undefined)
      .finally(() => {
        refreshInProgress = null;
      });
  }
  return refreshInProgress;
}

export function clearStoredSession() {
  localStorage.removeItem(ESTATE_ID_STORAGE_KEY);
}

export default clientRequest;
