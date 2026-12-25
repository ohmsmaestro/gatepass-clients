import type { PaymentIntent } from "../api/paymentsApi";

export type PaymentIntentStatus = PaymentIntent["status"];

const FAST_POLL_MILLISECONDS = 5_000;
const SLOW_POLL_MILLISECONDS = 15_000;
/** How long the payment is polled every 5 seconds before slowing down. */
const FAST_POLL_WINDOW_MILLISECONDS = 2 * 60_000;
/** A late bank answer is still awaited this long after the account expired. */
const GRACE_AFTER_EXPIRY_MILLISECONDS = 2 * 60_000;

/** Statuses after which a payment does not change again. */
export function isSettledStatus(status: PaymentIntentStatus): boolean {
  return (
    status === "SUCCEEDED" ||
    status === "FAILED" ||
    status === "EXPIRED" ||
    status === "CANCELLED"
  );
}

/**
 * How long to wait before reading the payment again, or `false` to stop:
 * every 5 seconds for the first 2 minutes of watching, then every 15
 * seconds, until the payment settles or 2 minutes after it expired. The
 * live connection usually answers first; this is the fallback.
 */
export function nextPollDelay(
  intent: PaymentIntent | undefined,
  watchStartedAt: number,
  now: number,
): number | false {
  if (intent === undefined) {
    return FAST_POLL_MILLISECONDS;
  }
  if (isSettledStatus(intent.status)) {
    return false;
  }
  const expiresAt = Date.parse(intent.expiresAt);
  if (
    Number.isFinite(expiresAt) &&
    now > expiresAt + GRACE_AFTER_EXPIRY_MILLISECONDS
  ) {
    return false;
  }
  return now - watchStartedAt < FAST_POLL_WINDOW_MILLISECONDS
    ? FAST_POLL_MILLISECONDS
    : SLOW_POLL_MILLISECONDS;
}

/**
 * Whether the account or dial string has run out with no answer from the
 * platform: the screen then shows the expired state by itself.
 */
export function hasRunOut(intent: PaymentIntent, now: number): boolean {
  if (intent.status === "EXPIRED") {
    return true;
  }
  const expiresAt = Date.parse(intent.expiresAt);
  return (
    !isSettledStatus(intent.status) &&
    Number.isFinite(expiresAt) &&
    now > expiresAt + GRACE_AFTER_EXPIRY_MILLISECONDS
  );
}

/** Whole seconds until the account expires, never below zero. */
export function secondsUntilExpiry(intent: PaymentIntent, now: number): number {
  const expiresAt = Date.parse(intent.expiresAt);
  return Number.isFinite(expiresAt)
    ? Math.max(0, Math.round((expiresAt - now) / 1000))
    : 0;
}
