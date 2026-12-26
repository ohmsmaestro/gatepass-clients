import { firstNameOf, lagosDayKey, daysBetweenDayKeys } from "@gatepass/core";
import { copy } from "../../../copy/en";
import type {
  HouseholdMember,
  HouseholdPermissionCode,
} from "../api/householdApi";

/** The chips a card can show; `RENT` exists only on the owner's card. */
export type MemberChip = HouseholdPermissionCode | "RENT";

export interface MemberCardView {
  key: string;
  /** Set for a member the owner can open in the member sheet. */
  memberId: string | null;
  name: string;
  /** The person's own name, without the "(you)" of the owner card: for the initials. */
  personName: string;
  roleLine: string;
  pill: "owner" | "active" | "pending";
  chips: readonly MemberChip[];
}

/** The switches of the form and the sheet, as the platform's permission list. */
export interface MemberPermissionSwitches {
  canCreatePasses: boolean;
  getsGateRequests: boolean;
  canBuyPower: boolean;
}

/** What the tenant on the tenancy may do: everything, drawn as three chips. */
const OWNER_CHIPS: readonly MemberChip[] = ["PASSES", "RENT", "GATE_REQUESTS"];

const CHIP_ORDER: readonly HouseholdPermissionCode[] = [
  "PASSES",
  "GATE_REQUESTS",
  "BUY_POWER",
];

/** The owner's own card, first in the list. */
export function ownerCard(fullName: string, isViewer: boolean): MemberCardView {
  return {
    key: "owner",
    memberId: null,
    name: isViewer ? copy.household.list.ownerName(fullName) : fullName,
    personName: fullName,
    roleLine: copy.household.list.ownerRole,
    pill: "owner",
    chips: OWNER_CHIPS,
  };
}

/** The chips of a member, in the design's order; no grant at all reads "View only". */
export function memberChips(
  permissions: readonly HouseholdPermissionCode[],
): MemberChip[] {
  const grantedChips = CHIP_ORDER.filter((permission) =>
    permissions.includes(permission),
  );
  // A member who cannot make passes is "View only", whatever else is on.
  return permissions.includes("PASSES")
    ? grantedChips
    : ["VIEW_ONLY", ...grantedChips];
}

/** Members who left are not listed; pending invites are. */
export function memberCards(
  members: readonly HouseholdMember[],
): MemberCardView[] {
  return members
    .filter((member) => member.status !== "REMOVED")
    .map((member) => {
      const isPending = member.status === "PENDING";
      return {
        key: member.id,
        memberId: member.id,
        name: member.name,
        personName: member.name,
        roleLine: isPending
          ? copy.household.list.invitedRole(member.phoneMasked)
          : copy.household.list.memberRole(
              member.relationship,
              member.phoneMasked,
            ),
        pill: isPending ? "pending" : "active",
        chips: memberChips(member.permissions),
      };
    });
}

export function switchesFromPermissions(
  permissions: readonly HouseholdPermissionCode[],
): MemberPermissionSwitches {
  return {
    canCreatePasses: permissions.includes("PASSES"),
    getsGateRequests: permissions.includes("GATE_REQUESTS"),
    canBuyPower: permissions.includes("BUY_POWER"),
  };
}

/** The permission list the platform stores; every switch off is `VIEW_ONLY`. */
export function permissionsFromSwitches(
  switches: MemberPermissionSwitches,
): HouseholdPermissionCode[] {
  const permissions: HouseholdPermissionCode[] = [
    ...(switches.canCreatePasses ? (["PASSES"] as const) : []),
    ...(switches.getsGateRequests ? (["GATE_REQUESTS"] as const) : []),
    ...(switches.canBuyPower ? (["BUY_POWER"] as const) : []),
  ];
  return permissions.length > 0 ? permissions : ["VIEW_ONLY"];
}

/** "In 7 days", from the invite's expiry. */
export function inviteExpiryText(expiresAt: string, now: Date): string {
  const dayCount = daysBetweenDayKeys(lagosDayKey(now), lagosDayKey(expiresAt));
  return dayCount > 0
    ? copy.household.invited.expiresInDays(dayCount)
    : copy.household.invited.expiresToday;
}

/** The sentence under "Invite sent to …": its last clause follows what was granted. */
export function invitedBody(
  unitLabel: string,
  grants: { canCreatePasses: boolean; getsGateRequests: boolean },
): string {
  const invitedCopy = copy.household.invited;
  const lastClause = grants.canCreatePasses
    ? invitedCopy.bodyPasses(unitLabel)
    : grants.getsGateRequests
      ? invitedCopy.bodyGateRequests(unitLabel)
      : invitedCopy.bodyViewOnly(unitLabel);
  return `${invitedCopy.bodyLead} ${lastClause}`;
}

export function memberFirstName(member: Pick<HouseholdMember, "name">): string {
  return firstNameOf(member.name);
}
