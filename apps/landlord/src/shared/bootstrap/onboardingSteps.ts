import type { Schema } from "@gatepass/api-client";
import { resolveLandlordContext } from "./landlordContext";

type Memberships = Schema<"AuthMemberships">;

/** The routes the registration stack can resume at once a session exists. */
export type OnboardingStepRoute = "NoLandlordAccess" | "CreatePin" | "Kyc";

interface OnboardingProgress {
  pinSet: boolean;
  memberships: Memberships;
  /**
   * The answer of `GET /landlord/onboarding` for the landlord's profile,
   * when it could be read; `null` offline or before the first read.
   */
  onboarding: Schema<"LandlordOnboarding"> | null;
}

/**
 * The first set-up step a signed-in account still owes, or `null` when it
 * can go to the main app (SYSTEM_DESIGN section 3.1). Decided from server
 * facts only:
 *
 * 1. no landlord or caretaker membership → the "no landlord account" notice
 *    (a root screen, not a step of the registration stack);
 * 2. no app PIN yet → create one;
 * 3. a landlord whose identity is not verified → verify it (no skip). The
 *    identity state is the one `GET /landlord/onboarding` gives (TICKETS
 *    LND-110); the copy in `/auth/me` stands in when that could not be read.
 *
 * Payout set-up and the first property are never forced: `payoutAccountSet`
 * and `propertiesCount` only feed the set-up checklist on 111. Caretakers
 * skip 3.
 */
export function nextOnboardingStep({
  pinSet,
  memberships,
  onboarding,
}: OnboardingProgress): OnboardingStepRoute | null {
  const landlordContext = resolveLandlordContext(memberships);
  if (landlordContext === null) {
    return "NoLandlordAccess";
  }
  if (!pinSet) {
    return "CreatePin";
  }
  if (
    landlordContext.role === "LANDLORD" &&
    (onboarding?.kycStatus ?? landlordContext.kycStatus) !== "VERIFIED"
  ) {
    return "Kyc";
  }
  return null;
}
