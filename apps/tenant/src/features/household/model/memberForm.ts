import { normalizeNigerianPhone } from "@gatepass/core";
import { copy } from "../../../copy/en";
import type { InviteHouseholdMemberRequest } from "../api/householdApi";
import { permissionsFromSwitches } from "./householdView";

export const MEMBER_NAME_MAXIMUM_LENGTH = 60;

export const RELATIONSHIPS = ["Spouse", "Family", "Flatmate", "Other"] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];

/** What the "Add a member" form (58) holds while it is open. */
export interface MemberFormValues {
  name: string;
  /** National number as typed: `809 220 1934`. */
  phone: string;
  relationship: Relationship | null;
  canCreatePasses: boolean;
  getsGateRequests: boolean;
}

export const INITIAL_MEMBER_FORM_VALUES: MemberFormValues = {
  name: "",
  phone: "",
  relationship: null,
  canCreatePasses: true,
  getsGateRequests: true,
};

export interface MemberFormErrors {
  name?: string;
  phone?: string;
  relationship?: string;
}

export function memberFormErrors(values: MemberFormValues): MemberFormErrors {
  return {
    name: values.name.trim() === "" ? copy.household.form.nameRequired : undefined,
    phone:
      normalizeNigerianPhone(values.phone) === null
        ? copy.common.phoneInvalid
        : undefined,
    relationship:
      values.relationship === null
        ? copy.household.form.relationshipRequired
        : undefined,
  };
}

/** The invite request of a valid form, or `null` while a field is wrong. */
export function inviteRequestFromForm(
  values: MemberFormValues,
): InviteHouseholdMemberRequest | null {
  const phone = normalizeNigerianPhone(values.phone);
  if (values.name.trim() === "" || phone === null || values.relationship === null) {
    return null;
  }
  return {
    name: values.name.trim(),
    phone,
    relationship: values.relationship,
    permissions: permissionsFromSwitches({
      canCreatePasses: values.canCreatePasses,
      getsGateRequests: values.getsGateRequests,
      // Granted from the member sheet once they have joined (D-23).
      canBuyPower: false,
    }),
  };
}
