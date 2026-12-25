import type { Schema } from "@gatepass/api-client";
import { establishSession, useApiClient } from "@gatepass/mobile-shell";
import { useCallback } from "react";
import { tenantNeedsOnboarding } from "../../../app/onboardingProgress";

/**
 * Turns the answer of a sign-in, a new-device check or a sign-up into the
 * running session. The root navigator then swaps to onboarding or the main
 * app by itself; the calling screen does not navigate.
 */
export function useSessionEntry() {
  const apiClient = useApiClient();
  return useCallback(
    (authSession: Schema<"AuthSession">, options?: { pinSet?: boolean }) =>
      establishSession({
        apiClient,
        authSession,
        pinSet: options?.pinSet,
        needsOnboarding: tenantNeedsOnboarding,
      }),
    [apiClient],
  );
}
