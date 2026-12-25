import type { Schema } from "@gatepass/api-client";
import { isNigerianPhone, normalizeNigerianPhone } from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

export type Caretaker = Schema<"LandlordCaretaker">;
export type CaretakerPermission = Schema<"LandlordCaretakerPermission">;
type CreateCaretakerRequest = Schema<"LandlordCreateCaretakerRequest">;

/** The three switches, in the order 138 draws them. */
export const CARETAKER_PERMISSIONS: readonly CaretakerPermission[] = [
  "RECORD_CASH",
  "INVITE_TENANTS",
  "SEE_LEDGER",
];

/** A property as the chips and the sub-lines need it. */
export interface CaretakerPropertyOption {
  id: string;
  name: string;
}

export function caretakerFullName(
  caretaker: Pick<Caretaker, "firstName" | "lastName">,
): string {
  return `${caretaker.firstName} ${caretaker.lastName}`.trim();
}

/** The caretakers the list shows: a removed one is not listed. */
export function listedCaretakers(
  caretakers: readonly Caretaker[],
): Caretaker[] {
  return caretakers.filter((caretaker) => caretaker.status !== "REMOVED");
}

/** "Invited" until the caretaker has accepted. */
export function isCaretakerInvited(caretaker: Caretaker): boolean {
  return caretaker.status === "PENDING";
}

export function caretakerStatusPill(caretaker: Caretaker): {
  label: string;
  tone: "allow" | "check";
} {
  return isCaretakerInvited(caretaker)
    ? { label: copy.s138.statusInvited, tone: "check" }
    : { label: copy.s138.statusActive, tone: "allow" };
}

/** The names of the chosen properties, in the order of the landlord's list. */
export function propertyNamesOf(
  propertyIds: readonly string[],
  properties: readonly CaretakerPropertyOption[],
): string[] {
  return properties
    .filter((property) => propertyIds.includes(property.id))
    .map((property) => property.name);
}

/** The permissions in the order of the switches. */
export function orderedPermissions(
  permissions: readonly CaretakerPermission[],
): CaretakerPermission[] {
  return CARETAKER_PERMISSIONS.filter((permission) =>
    permissions.includes(permission),
  );
}

/**
 * "Palm Estate · records cash, invites tenants": the caretaker's own
 * properties and permissions. Without a known property name only the
 * permissions are said.
 */
export function caretakerSummaryLine(
  caretaker: Caretaker,
  properties: readonly CaretakerPropertyOption[],
): string {
  const permissionPhrases =
    orderedPermissions(caretaker.permissions)
      .map((permission) => copy.labels.caretakerPermission[permission])
      .join(", ") || copy.s138.summaryNoPermissions;
  const propertyNames = propertyNamesOf(caretaker.propertyIds, properties).join(
    ", ",
  );
  return propertyNames
    ? copy.s138.summaryLine(propertyNames, permissionPhrases)
    : permissionPhrases;
}

/** "Record cash, see ledger" on 139; "Nothing yet" without a permission. */
export function grantedPermissionsLabel(
  permissions: readonly CaretakerPermission[],
): string {
  const permissionPhrases = orderedPermissions(permissions).map(
    (permission) => copy.s139.permissionPhrases[permission],
  );
  return permissionPhrases.length > 0
    ? copy.s139.canList(permissionPhrases)
    : copy.s139.canNothing;
}

const permissionSchema = z.enum([
  "RECORD_CASH",
  "INVITE_TENANTS",
  "SEE_LEDGER",
]);

/**
 * 138 · the invite form. The phone is the national number under the +234
 * prefix; properties and permissions are the chosen ids and codes.
 */
export const caretakerInviteFormSchema = z.object({
  firstName: z.string().trim().min(1, copy.s138.firstNameRequired),
  lastName: z.string().trim().min(1, copy.s138.lastNameRequired),
  phone: z.string().refine(isNigerianPhone, copy.common.phoneInvalid),
  propertyIds: z.array(z.string()).min(1, copy.s138.propertyRequired),
  permissions: z.array(permissionSchema),
});

export type CaretakerInviteFormValues = z.infer<
  typeof caretakerInviteFormSchema
>;

/** "Record cash payments" and "See the ledger" start on (138). */
export const CARETAKER_INVITE_DEFAULT_VALUES: CaretakerInviteFormValues = {
  firstName: "",
  lastName: "",
  phone: "",
  propertyIds: [],
  permissions: ["RECORD_CASH", "SEE_LEDGER"],
};

/** Request field → form field, for `VALIDATION_FAILED` details. */
export const CARETAKER_REQUEST_FIELDS: Readonly<
  Record<string, keyof CaretakerInviteFormValues>
> = {
  firstName: "firstName",
  lastName: "lastName",
  phone: "phone",
  propertyIds: "propertyIds",
  permissions: "permissions",
};

/** The body of `POST /landlord/caretakers`, or `null` for an invalid phone. */
export function buildCreateCaretakerRequest(
  formValues: CaretakerInviteFormValues,
): CreateCaretakerRequest | null {
  const phone = normalizeNigerianPhone(formValues.phone);
  if (phone === null) {
    return null;
  }
  return {
    firstName: formValues.firstName.trim(),
    lastName: formValues.lastName.trim(),
    phone,
    propertyIds: formValues.propertyIds,
    permissions: orderedPermissions(formValues.permissions),
  };
}

/** A list with one value switched in or out. */
export function withToggled<Value>(
  values: readonly Value[],
  value: Value,
  isIncluded: boolean,
): Value[] {
  const otherValues = values.filter((listedValue) => listedValue !== value);
  return isIncluded ? [...otherValues, value] : otherValues;
}

/** Whether two selections hold the same values, whatever their order. */
export function isSameSelection(
  firstValues: readonly string[],
  secondValues: readonly string[],
): boolean {
  return (
    firstValues.length === secondValues.length &&
    firstValues.every((value) => secondValues.includes(value))
  );
}
