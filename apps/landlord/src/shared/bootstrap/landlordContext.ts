import type { Schema } from "@gatepass/api-client";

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
 * Chooses the context from the memberships of `/auth/me`: the first landlord
 * profile that is not closed, otherwise the first active caretaker
 * membership. `null` means the account has no place in this app.
 */
export function resolveLandlordContext(
  memberships: Memberships | null,
): LandlordContext | null {
  if (memberships === null) {
    return null;
  }
  const landlordProfile = memberships.landlordProfiles.find(
    (profile) => profile.status !== "CLOSED",
  );
  if (landlordProfile) {
    return {
      role: "LANDLORD",
      landlordProfileId: landlordProfile.landlordProfileId,
      estateName: landlordProfile.estateName,
      kycStatus: landlordProfile.kycStatus,
    };
  }
  const caretakerMembership = memberships.caretakerOf.find(
    (membership) => membership.status === "ACTIVE",
  );
  if (caretakerMembership) {
    return {
      role: "CARETAKER",
      landlordProfileId: caretakerMembership.landlordProfileId,
      estateName: caretakerMembership.estateName,
      landlordName: caretakerMembership.landlordName,
      permissions: caretakerMembership.permissions,
      propertyIds: caretakerMembership.propertyIds,
    };
  }
  return null;
}
