import { createIdempotencyKey } from "@gatepass/api-client";
import { useCallback, useRef } from "react";

interface Submission {
  idempotencyKey: string;
  /** The request body the key was issued for. */
  bodyFingerprint: string;
}

/**
 * The `Idempotency-Key` of one form or sheet instance. The same body always
 * gets the same key, so a retry after a timeout or a double tap cannot
 * create a second record; the platform answers the repeat with the first
 * result. A changed body is a new submission and gets a new key (the
 * platform refuses a reused key with a different body as
 * `IDEMPOTENCY_KEY_REUSED`).
 */
export function useSubmissionKey() {
  const submission = useRef<Submission | null>(null);

  /** The key to send with this body. */
  const keyFor = useCallback((requestBody: unknown): string => {
    const bodyFingerprint = JSON.stringify(requestBody);
    if (submission.current?.bodyFingerprint !== bodyFingerprint) {
      submission.current = {
        idempotencyKey: createIdempotencyKey(),
        bodyFingerprint,
      };
    }
    return submission.current.idempotencyKey;
  }, []);

  /** Forgets the key: after a success, or after `IDEMPOTENCY_KEY_REUSED`. */
  const renewKey = useCallback(() => {
    submission.current = null;
  }, []);

  return { keyFor, renewKey };
}
