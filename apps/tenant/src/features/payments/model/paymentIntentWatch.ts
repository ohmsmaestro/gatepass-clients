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

/**
 * Where the payer's money is once a payment has ended without success:
 *
 * - `NOT_DEBITED`: nothing left their account (`notDebited: true`);
 * - `IN_WALLET`: money did arrive (short, over, late or for a bill that
 *   can no longer be paid) and was credited whole to their wallet
 *   (`notDebited: false`, with `receivedKobo`);
 * - `UNKNOWN`: the answer does not say.
 */
export type MoneyOutcome = "NOT_DEBITED" | "IN_WALLET" | "UNKNOWN";

export function moneyOutcomeOf(intent: PaymentIntent): MoneyOutcome {
  if (intent.status === "SUCCEEDED" || !isSettledStatus(intent.status)) {
    return "UNKNOWN";
  }
  if (intent.notDebited === true) {
    return "NOT_DEBITED";
  }
  if (intent.notDebited === false) {
    return "IN_WALLET";
  }
  return "UNKNOWN";
}

/**
 * Whether the payment ended on the "didn't go through" screen (39): a
 * failure, or an expired or cancelled attempt whose money arrived anyway
 * and is in the wallet.
 */
export function endedWithoutSuccess(intent: PaymentIntent): boolean {
  return intent.status === "FAILED" || moneyOutcomeOf(intent) === "IN_WALLET";
}
