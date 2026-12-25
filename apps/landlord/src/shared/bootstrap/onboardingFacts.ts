import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { create } from "zustand";
import { resolveLandlordContext } from "./landlordContext";

type Memberships = Schema<"AuthMemberships">;
export type OnboardingFacts = Schema<"LandlordOnboarding">;

const LOAD_TIMEOUT_MILLISECONDS = 5_000;

interface OnboardingFactsState {
  /** The profile the facts were read for; `null` before the first read. */
  landlordProfileId: string | null;
  facts: OnboardingFacts | null;
  remember: (landlordProfileId: string, facts: OnboardingFacts) => void;
  clear: () => void;
}

/**
 * What `GET /landlord/onboarding` last said about the landlord's set-up
 * (TICKETS LND-110). Kept in memory only: after a restart it is read again,
 * and offline the gate falls back to the identity state of `/auth/me`.
 */
export const useOnboardingFactsStore = create<OnboardingFactsState>(
  (setState) => ({
    landlordProfileId: null,
    facts: null,
    remember(landlordProfileId, facts) {
      setState({ landlordProfileId, facts });
    },
    clear() {
      setState({ landlordProfileId: null, facts: null });
    },
  }),
);

/** The stored facts when they are about this profile. */
export function onboardingFactsFor(
  landlordProfileId: string,
): OnboardingFacts | null {
  const state = useOnboardingFactsStore.getState();
  return state.landlordProfileId === landlordProfileId ? state.facts : null;
}

/**
 * Reads `GET /landlord/onboarding` for the landlord of these memberships
 * and remembers the answer. A caretaker has no set-up of their own, so
 * nothing is asked. A failed or slow read (offline) is not an error: the
 * gate then decides from `/auth/me`.
 */
export async function loadOnboardingFacts(
  apiClient: GatepassApiClient,
  memberships: Memberships,
): Promise<OnboardingFacts | null> {
  const landlordContext = resolveLandlordContext(memberships);
  if (landlordContext === null || landlordContext.role !== "LANDLORD") {
    return null;
  }
  const { landlordProfileId } = landlordContext;
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  try {
    const onboarding = await Promise.race([
      apiClient
        .GET("/landlord/onboarding", {
          params: { header: { "X-Landlord-Profile-Id": landlordProfileId } },
        })
        .then((answer) => answer.data ?? null),
      new Promise<null>((resolve) => {
        timeoutHandle = setTimeout(
          () => resolve(null),
          LOAD_TIMEOUT_MILLISECONDS,
        );
      }),
    ]);
    if (onboarding !== null) {
      useOnboardingFactsStore
        .getState()
        .remember(landlordProfileId, onboarding);
    }
    return onboarding;
  } catch {
    return onboardingFactsFor(landlordProfileId);
  } finally {
    clearTimeout(timeoutHandle);
  }
}
