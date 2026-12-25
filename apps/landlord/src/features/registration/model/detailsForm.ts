import { z } from "zod";
import type { OwnershipType } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";

const NAME_MAXIMUM_LENGTH = 60;

const requiredName = (message: string) =>
  z.string().trim().min(1, message).max(NAME_MAXIMUM_LENGTH, message);

/**
 * 104 · Your details. First and last name are required for a landlord or
 * caretaker invite (`NAME_REQUIRED`). The phone number is not part of the
 * form: it comes from the invite and is shown masked and read-only.
 */
export function detailsFormSchema(options: { needsOwnership: boolean }) {
  return z
    .object({
      firstName: requiredName(copy.s104.firstNameRequired),
      lastName: requiredName(copy.s104.lastNameRequired),
      middleName: z.string().trim().max(NAME_MAXIMUM_LENGTH),
      email: z.union([
        z.literal(""),
        z.string().trim().pipe(z.email(copy.s104.emailInvalid)),
      ]),
      ownershipType: z
        .enum(["OWNER", "FAMILY_PROPERTY", "MANAGING_AGENT"])
        .nullable(),
    })
    .refine(
      (values) => !options.needsOwnership || values.ownershipType !== null,
      { path: ["ownershipType"], message: copy.s104.ownershipRequired },
    );
}

export interface DetailsFormValues {
  firstName: string;
  lastName: string;
  middleName: string;
  email: string;
  ownershipType: OwnershipType | null;
}

/**
 * The three ways of owning the units. The design draws "I own them"; the
 * other two labels are proposed (TICKETS LND-132).
 */
export const OWNERSHIP_OPTIONS: readonly {
  value: OwnershipType;
  label: string;
}[] = [
  { value: "OWNER", label: copy.s104.ownershipOwner },
  { value: "FAMILY_PROPERTY", label: copy.s104.ownershipFamilyProperty },
  { value: "MANAGING_AGENT", label: copy.s104.ownershipManagingAgent },
];

export function ownershipLabel(
  ownershipType: OwnershipType | null,
): string | undefined {
  return OWNERSHIP_OPTIONS.find((option) => option.value === ownershipType)
    ?.label;
}
