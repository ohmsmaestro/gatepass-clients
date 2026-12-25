import type { GatepassApiClient } from "@gatepass/api-client";
import {
  type OnboardingPolicy,
  type SessionStatus,
  restoreSession,
} from "@gatepass/mobile-shell";
import { refreshAccessToken } from "./session";

/**
 * Start-up work that must finish before the first route is chosen: open
 * storage, restore the session and load `/auth/me`. Fonts are loaded by
 * `useGatepassFonts` in LandlordApp.tsx. Called from the splash screen.
 */
export function bootstrap(
  apiClient: GatepassApiClient,
  needsOnboarding: OnboardingPolicy,
  minimumVisible?: Promise<void>,
): Promise<SessionStatus> {
  return restoreSession({
    apiClient,
    refreshAccessToken,
    needsOnboarding,
    minimumVisible,
  });
}
