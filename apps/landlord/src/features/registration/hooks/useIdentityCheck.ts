import type { Schema } from "@gatepass/api-client";
import { reloadAccount, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { afterIdentityVerified } from "../../../shared/api/invalidate";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { loadOnboardingFacts } from "../../../shared/bootstrap/onboardingFacts";
import { useVerifiedIdentityStore } from "../../../shared/bootstrap/registrationDraft";
import { analytics } from "../../../shared/analytics/analytics";
import { toAppError } from "../../../shared/api/errors";

export type IdentityMethod = Schema<"LandlordKycRequest">["method"];

export interface IdentityCheckInput {
  method: IdentityMethod;
  /** Eleven digits. Passed straight to the request and never kept. */
  identityNumber: string;
  /** `YYYY-MM-DD` */
  dateOfBirth: string;
}

export type IdentityCheckOutcome =
  | { kind: "verified"; legalName: string; method: IdentityMethod }
  /** The provider has not answered yet; the screen polls. */
  | { kind: "pending"; method: IdentityMethod }
  /** The provider answered that the details do not match. */
  | { kind: "failed" };

const POLL_INTERVAL_MILLISECONDS = 5_000;
const POLL_LIMIT_MILLISECONDS = 60_000;

/** Identity checks sent in this run of the app, for `lnd_kyc_result`. */
let identityAttemptCount = 0;

/**
 * `POST /landlord/kyc`. The identity number lives only in the request: it
 * is not written to a store, a cache key or a log (SYSTEM_DESIGN 4.3).
 * Throws `KYC_MISMATCH`, `KYC_ATTEMPTS_EXCEEDED` or
 * `KYC_PROVIDER_UNAVAILABLE` as `AppError`.
 */
export function useVerifyIdentity() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();

  const recordVerified = useCallback(
    async (legalName: string, method: IdentityMethod) => {
      useVerifiedIdentityStore.getState().remember(legalName, method);
      // `/auth/me` now says VERIFIED, so a restart does not ask again. The
      // session stays in set-up until the user leaves 108 or 110.
      const account = await reloadAccount(apiClient).catch(() => null);
      // The gate reads `GET /landlord/onboarding`: ask it again as well.
      if (account) {
        await loadOnboardingFacts(apiClient, account.memberships);
      }
      if (landlordProfileId !== null) {
        await afterIdentityVerified(queryClient, landlordProfileId);
      }
    },
    [apiClient, queryClient, landlordProfileId],
  );

  const verifyMutation = useMutation({
    // Never retried: each attempt counts against three a day.
    retry: false,
    onMutate({ method }) {
      identityAttemptCount += 1;
      analytics.track("lnd_kyc_submitted", { method });
    },
    onSuccess(outcome) {
      analytics.track("lnd_kyc_result", {
        result: outcome.kind,
        attempt: identityAttemptCount,
      });
    },
    onError(thrownValue) {
      analytics.track("lnd_kyc_result", {
        result: toAppError(thrownValue).code,
        attempt: identityAttemptCount,
      });
    },
    mutationFn: async ({
      method,
      identityNumber,
      dateOfBirth,
    }: IdentityCheckInput): Promise<IdentityCheckOutcome> => {
      const { data: checkResult } = await apiClient.POST("/landlord/kyc", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
        body: { method, idNumber: identityNumber, dateOfBirth },
      });
      if (!checkResult) {
        throw new Error("The identity answer was empty.");
      }
      if (checkResult.kycStatus === "VERIFIED") {
        const legalName = checkResult.legalName ?? "";
        await recordVerified(legalName, method);
        return { kind: "verified", legalName, method };
      }
      if (checkResult.kycStatus === "PENDING") {
        return { kind: "pending", method };
      }
      return { kind: "failed" };
    },
  });

  return { verifyMutation, recordVerified };
}

export type IdentityPollState = "idle" | "polling" | "timedOut";

interface IdentityPollOptions {
  onVerified: (legalName: string) => void;
  onFailed: () => void;
}

/**
 * While the provider is still checking: asks `GET /landlord/onboarding`
 * every 5 seconds for up to 60 seconds. On VERIFIED the legal name is read
 * from `GET /landlord/account`.
 */
export function useIdentityPoll({ onVerified, onFailed }: IdentityPollOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const [pollState, setPollState] = useState<IdentityPollState>("idle");
  const callbacks = useRef({ onVerified, onFailed });
  callbacks.current = { onVerified, onFailed };

  useEffect(() => {
    if (pollState !== "polling") {
      return undefined;
    }
    let isCancelled = false;
    const startedAt = Date.now();

    async function askOnce() {
      try {
        const header = requireLandlordProfileHeader(landlordProfileId);
        const { data: onboarding } = await apiClient.GET(
          "/landlord/onboarding",
          { params: { header } },
        );
        if (isCancelled || !onboarding) {
          return;
        }
        if (onboarding.kycStatus === "VERIFIED") {
          const { data: account } = await apiClient.GET("/landlord/account", {
            params: { header },
          });
          if (!isCancelled) {
            setPollState("idle");
            callbacks.current.onVerified(account?.profile.legalName ?? "");
          }
          return;
        }
        if (onboarding.kycStatus === "FAILED") {
          setPollState("idle");
          callbacks.current.onFailed();
          return;
        }
      } catch {
        // A missed answer is asked again at the next tick.
      }
      if (!isCancelled && Date.now() - startedAt >= POLL_LIMIT_MILLISECONDS) {
        setPollState("timedOut");
      }
    }

    const intervalHandle = setInterval(
      () => void askOnce(),
      POLL_INTERVAL_MILLISECONDS,
    );
    return () => {
      isCancelled = true;
      clearInterval(intervalHandle);
    };
  }, [pollState, apiClient, landlordProfileId]);

  const startPolling = useCallback(() => setPollState("polling"), []);
  return { pollState, startPolling };
}
