import type { Schema } from "@gatepass/api-client";
import { useActiveLandlordProfileStore } from "./activeLandlordProfile";

type Memberships = Schema<"AuthMemberships">;

/**
 * The landlord profile the app acts for (SYSTEM_DESIGN section 3.2): the
 * user's own profile, or the landlord a caretaker works for. Every
 * `/landlord/**` request names it in `X-Landlord-Profile-Id`.
 */
export type LandlordContext =
  | {
      role: "LANDLORD";
      landlordProfileId: string;
      estateName: string;
      kycStatus: Schema<"AuthMembershipLandlordProfile">["kycStatus"];
    }
  | {
      role: "CARETAKER";
      landlordProfileId: string;
      estateName: string;
      /** The landlord the caretaker works for. */
      landlordName: string;
      /** What the landlord lets this caretaker do. */
      permissions: readonly CaretakerPermission[];
      /** The only properties this caretaker sees. */
      propertyIds: readonly string[];
    };

export type CaretakerPermission =
  Schema<"AuthMembershipCaretaker">["permissions"][number];

/**
 * Every context the account can work in: its own landlord profiles that
 * are not closed, then the landlords it is an active caretaker for.
 */
export function listLandlordContexts(
  memberships: Memberships | null,
): LandlordContext[] {
  if (memberships === null) {
    return [];
  }
  const ownProfiles: LandlordContext[] = memberships.landlordProfiles
    .filter((profile) => profile.status !== "CLOSED")
    .map((profile) => ({
      role: "LANDLORD",
      landlordProfileId: profile.landlordProfileId,
      estateName: profile.estateName,
      kycStatus: profile.kycStatus,
    }));
  const caretakerContexts: LandlordContext[] = memberships.caretakerOf
    .filter((membership) => membership.status === "ACTIVE")
    .map((membership) => ({
      role: "CARETAKER",
      landlordProfileId: membership.landlordProfileId,
      estateName: membership.estateName,
      landlordName: membership.landlordName,
      permissions: membership.permissions,
      propertyIds: membership.propertyIds,
    }));
  return [...ownProfiles, ...caretakerContexts];
}

/**
 * Chooses the context from the memberships of `/auth/me`: the one the user
 * picked last (when it still exists), otherwise the first landlord profile
 * that is not closed, otherwise the first active caretaker membership.
 * `null` means the account has no place in this app.
 */
export function resolveLandlordContext(
  memberships: Memberships | null,
  selectedProfileId: string | null = useActiveLandlordProfileStore.getState()
    .selectedProfileId,
): LandlordContext | null {
  const landlordContexts = listLandlordContexts(memberships);
  return (
    landlordContexts.find(
      (landlordContext) =>
        landlordContext.landlordProfileId === selectedProfileId,
    ) ??
    landlordContexts[0] ??
    null
  );
}

/**
 * Whether "Which landlord?" has to be asked (TICKETS LND-206): a caretaker
 * for several landlords, with no own profile, who has not chosen yet (or
 * whose choice no longer exists). An account with its own landlord profile
 * starts in it and switches from the estate pill on 137.
 */
export function needsLandlordChoice(
  memberships: Memberships | null,
  selectedProfileId: string | null,
): boolean {
  const landlordContexts = listLandlordContexts(memberships);
  if (landlordContexts.length < 2) {
    return false;
  }
  if (landlordContexts.some((context) => context.role === "LANDLORD")) {
    return false;
  }
  return !landlordContexts.some(
    (context) => context.landlordProfileId === selectedProfileId,
  );
}
