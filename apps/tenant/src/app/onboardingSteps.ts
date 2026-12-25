import type { Schema } from "@gatepass/api-client";

type Memberships = Schema<"AuthMemberships">;
export type InvitedTenancy = Schema<"AuthMembershipTenancy">;

/** The routes the onboarding stack can resume at. */
export type OnboardingStepRoute = "CreatePin" | "InviteReview" | "FirstPass";

interface OnboardingProgress {
  pinSet: boolean;
  memberships: Memberships;
  /** Whether this account has already seen the first-pass coach on this phone. */
  hasSeenFirstRun: boolean;
}

/** The tenancy the landlord has invited the user to and that is not confirmed yet. */
export function findInvitedTenancy(
  memberships: Memberships,
): InvitedTenancy | undefined {
  return memberships.tenancies.find(
    (tenancy) => tenancy.status === "INVITED" && tenancy.inviteId !== undefined,
  );
}

/** A home the user rents (not one they belong to as a household member). */
export function findRentedHome(
  memberships: Memberships,
): InvitedTenancy | undefined {
  return memberships.tenancies.find(
    (tenancy) => tenancy.status === "ACTIVE" || tenancy.status === "ENDING",
  );
}

function hasHome(memberships: Memberships): boolean {
  return (
    findRentedHome(memberships) !== undefined ||
    memberships.householdOf.some((household) => household.status === "ACTIVE")
  );
}

/**
 * The first set-up step a signed-in account still owes, or `null` when it
 * can go to the main app (SYSTEM_DESIGN section 3, "resume points"):
 *
 * 1. no app PIN yet → create one;
 * 2. a tenancy invite waiting and no home yet → review it;
 * 3. rents a home and has not seen the first-pass coach → show it.
 *
 * Household members skip 2 and 3.
 */
export function nextOnboardingStep({
  pinSet,
  memberships,
  hasSeenFirstRun,
}: OnboardingProgress): OnboardingStepRoute | null {
  if (!pinSet) {
    return "CreatePin";
  }
  if (findInvitedTenancy(memberships) !== undefined && !hasHome(memberships)) {
    return "InviteReview";
  }
  if (findRentedHome(memberships) !== undefined && !hasSeenFirstRun) {
    return "FirstPass";
  }
  return null;
}
