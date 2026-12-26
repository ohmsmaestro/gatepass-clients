import {
  type GatepassApiClient,
  AppError,
  NETWORK_OFFLINE_CODE,
} from "@gatepass/api-client";
import {
  reloadAccount,
  useApiClient,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useCallback } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { copy } from "../copy/en";
import { analytics, currentAnalyticsRoute } from "./analytics";
import { APP_UPDATE_REQUIRED_CODE, useAppVersionStore } from "./appVersion";
import { showAppToast } from "./appToast";
import { generalErrorMessage, toAppError } from "./errors";
import { STEP_UP_CANCELLED_CODE } from "./stepUp";

/**
 * The error table of SYSTEM_DESIGN section 11 for everything a screen does
 * not handle by code itself. A screen handles the codes it owns inline (its
 * ticket names them) and passes the rest to `reportUnhandledError`; errors
 * of mutations marked `meta: { reportsErrors: true }` arrive here on their
 * own (see `GlobalErrorHandling`).
 *
 * | Code | Behaviour |
 * |---|---|
 * | `AUTH_TOKEN_EXPIRED` | The API client refreshes and replays once (packages/api-client). |
 * | `AUTH_REQUIRED`, `AUTH_REFRESH_INVALID`, `AUTH_REFRESH_REUSED` | The API client ends the session; sign-in shows "You've been signed out". Nothing here. |
 * | `STEP_UP_REQUIRED` | `withStepUp` (lib/stepUp.ts) opens the PIN sheet and replays with the same idempotency key. A cancelled sheet is silent. |
 * | `APP_UPDATE_REQUIRED` (426) | The "Update Gatepass" screen blocks the app. |
 * | `ACCESS_DENIED`, `TENANCY_NOT_ACTIVE` | `me` is read again first (permissions or the home may have changed), then "You don’t have access to that". |
 * | `RATE_LIMITED` | "Too many tries. Wait a moment."; repeats are held back until `retryAfterSeconds` has passed. |
 * | 502 / 503, `SERVICE_UNAVAILABLE` | "Gatepass is having trouble right now. Try again." |
 * | `NETWORK_OFFLINE`, `NETWORK_TIMEOUT` | "No internet. Check your connection and try again." |
 * | `VALIDATION_FAILED` | `applyFieldErrors` puts `details[].field` under the form fields; unknown fields toast the first message. |
 * | `CONFLICT_STALE_VERSION` | "This changed elsewhere. Check and try again." |
 * | anything else | The platform's own `message`. |
 */

/** Codes that are dealt with elsewhere and must never raise a toast. */
const SILENT_CODES: ReadonlySet<string> = new Set([
  "AUTH_TOKEN_EXPIRED",
  "AUTH_REQUIRED",
  "AUTH_REFRESH_INVALID",
  "AUTH_REFRESH_REUSED",
  "STEP_UP_REQUIRED",
  STEP_UP_CANCELLED_CODE,
  APP_UPDATE_REQUIRED_CODE,
]);

/** Codes that mean the user's place in the home may have changed. */
const ACCOUNT_RELOAD_CODES: ReadonlySet<string> = new Set([
  "ACCESS_DENIED",
  "TENANCY_NOT_ACTIVE",
]);

/** `me` is not read again more often than this, however many calls are refused. */
const ACCOUNT_RELOAD_GAP_MILLISECONDS = 10_000;
const DEFAULT_RATE_LIMIT_WAIT_SECONDS = 5;

let lastAccountReloadAt = 0;
let rateLimitedUntil = 0;

/** How long the platform asked the app to wait (`RATE_LIMITED` details), in seconds. */
export function retryAfterSeconds(error: AppError): number | undefined {
  return error.numberDetail("retryAfterSeconds");
}

/** The words of the global toast for an error. Empty for a silent one. */
export function globalErrorMessage(error: AppError): string {
  if (SILENT_CODES.has(error.code)) {
    return "";
  }
  switch (error.code) {
    case "ACCESS_DENIED":
      return copy.foundation.errors.accessDenied;
    case "CONFLICT_STALE_VERSION":
      return copy.foundation.errors.changedElsewhere;
    case "VALIDATION_FAILED": {
      const firstMessage = error.details.find(
        (errorDetail) => typeof errorDetail.message === "string",
      )?.message;
      return typeof firstMessage === "string" && firstMessage.length > 0
        ? firstMessage
        : generalErrorMessage(error);
    }
    default:
      return generalErrorMessage(error);
  }
}

/**
 * Reads `me` again after a refusal that may come from a changed role or a
 * lost home; the session store then moves the app to the right place (the
 * watch in `useSignedInFoundation`). At most once every ten seconds.
 */
export async function reloadAccountAfterRefusal(
  apiClient: GatepassApiClient,
): Promise<void> {
  const now = Date.now();
  if (
    now - lastAccountReloadAt < ACCOUNT_RELOAD_GAP_MILLISECONDS ||
    useSessionStore.getState().status !== "signedIn"
  ) {
    return;
  }
  lastAccountReloadAt = now;
  try {
    await reloadAccount(apiClient);
  } catch {
    // Still refused or offline: the words below are shown either way.
  }
}

/**
 * What every failed request goes through, handled by a screen or not: an
 * outdated build raises the update screen, and a refusal that may come
 * from a changed role re-reads `me`. Never shows anything itself.
 */
export function noteRequestError(
  thrownValue: unknown,
  apiClient: GatepassApiClient,
): void {
  if (!(thrownValue instanceof AppError)) {
    return;
  }
  if (__DEV__) {
    // A development build names every refused request in the Metro log.
    console.warn(
      "Request failed",
      thrownValue.status ?? "(no answer)",
      thrownValue.code,
      thrownValue.message,
      thrownValue.cause ?? "",
    );
  }
  if (
    thrownValue.code === APP_UPDATE_REQUIRED_CODE ||
    thrownValue.status === 426
  ) {
    // `details: [{ updateUrl }]`: the store page the update screen opens.
    useAppVersionStore
      .getState()
      .noteUpdateRequired(thrownValue.textDetail("updateUrl"));
    return;
  }
  if (ACCOUNT_RELOAD_CODES.has(thrownValue.code)) {
    void reloadAccountAfterRefusal(apiClient);
  }
}

/**
 * The global handler: a toast with the words of the table above. Call it
 * from the fallback branch of a screen's own error handling, or mark the
 * mutation `meta: { reportsErrors: true }` and leave out `onError`.
 *
 * With `retry`, the toast carries "Try again" when sending the same thing
 * again is safe: the request never left the phone (`NETWORK_OFFLINE`) or
 * the platform was not reachable (502 / 503). A timed-out write may have
 * been saved, so it is not offered again from a toast.
 */
export async function reportUnhandledError(
  thrownValue: unknown,
  apiClient: GatepassApiClient,
  retry?: () => void,
): Promise<void> {
  const appError = toAppError(thrownValue);
  if (SILENT_CODES.has(appError.code)) {
    return;
  }
  if (appError.code === "RATE_LIMITED") {
    const now = Date.now();
    if (now < rateLimitedUntil) {
      // Already said; saying it again would only stack toasts.
      return;
    }
    rateLimitedUntil =
      now +
      (retryAfterSeconds(appError) ?? DEFAULT_RATE_LIMIT_WAIT_SECONDS) * 1000;
  }
  if (ACCOUNT_RELOAD_CODES.has(appError.code)) {
    await reloadAccountAfterRefusal(apiClient);
  }
  const canRetry =
    retry !== undefined &&
    (appError.code === NETWORK_OFFLINE_CODE ||
      appError.code === "SERVICE_UNAVAILABLE" ||
      appError.status === 502 ||
      appError.status === 503);
  analytics.track("error_shown", {
    code: appError.code,
    route: currentAnalyticsRoute(),
  });
  showAppToast(
    globalErrorMessage(appError),
    canRetry
      ? { action: { label: copy.common.tryAgain, onPress: retry } }
      : undefined,
  );
}

/** `reportUnhandledError` bound to the app's API client, for screens and hooks. */
export function useReportUnhandledError(): (
  thrownValue: unknown,
  retry?: () => void,
) => void {
  const apiClient = useApiClient();
  return useCallback(
    (thrownValue: unknown, retry?: () => void) => {
      void reportUnhandledError(thrownValue, apiClient, retry);
    },
    [apiClient],
  );
}

/**
 * Puts a `VALIDATION_FAILED` answer under the form's fields: each
 * `details[].field` that the form has gets the platform's sentence.
 * `fieldNames` maps a request field to the form field when they differ
 * (`{ newPhone: "phone" }`). Returns `true` when at least one field took a
 * message; otherwise the caller falls through to the global handler.
 */
export function applyFieldErrors<FormValues extends FieldValues>(
  thrownValue: unknown,
  setError: UseFormSetError<FormValues>,
  formFields: readonly Path<FormValues>[],
  fieldNames: Readonly<Record<string, Path<FormValues>>> = {},
): boolean {
  const appError = toAppError(thrownValue);
  if (appError.code !== "VALIDATION_FAILED") {
    return false;
  }
  let hasFieldError = false;
  for (const errorDetail of appError.details) {
    const requestField = errorDetail.field;
    if (typeof requestField !== "string") {
      continue;
    }
    const formField =
      fieldNames[requestField] ??
      formFields.find((candidateField) => candidateField === requestField);
    if (formField === undefined) {
      continue;
    }
    const message = appError.fieldMessage(requestField);
    setError(formField, {
      type: "server",
      message: message ?? copy.foundation.errors.fieldInvalid,
    });
    hasFieldError = true;
  }
  return hasFieldError;
}
