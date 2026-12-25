/**
 * Household, MemberSheet, MemberInvited (58, 59).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { Household } from "./screens/Household";
import { MemberInvited } from "./screens/MemberInvited";
import { MemberSheet } from "./screens/MemberSheet";

export { useHousehold } from "./hooks/useHousehold";
export type { HouseholdMember } from "./api/householdApi";

/** Route name → screen, for the routes this feature has built. */
export const householdScreens = {
  Household,
  MemberSheet,
  MemberInvited,
} as const;
