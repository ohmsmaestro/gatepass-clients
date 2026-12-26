import { z } from "zod";
import { copy } from "../../../copy/en";
import type { ProfileChanges, ProfileUser } from "../api/profileApi";

export const NAME_MAXIMUM_LENGTH = 40;
export const GUARD_DISPLAY_NAME_MAXIMUM_LENGTH = 20;

/**
 * Personal details (50): both names required, at most 40 characters; the
 * email is optional and checked only when present; the name guards see is
 * required, at most 20 characters.
 */
export const editProfileFormSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, copy.profile.editProfile.firstNameRequired)
    .max(NAME_MAXIMUM_LENGTH, copy.profile.editProfile.nameTooLong),
  lastName: z
    .string()
    .trim()
    .min(1, copy.profile.editProfile.lastNameRequired)
    .max(NAME_MAXIMUM_LENGTH, copy.profile.editProfile.nameTooLong),
  email: z
    .string()
    .trim()
    .refine(
      (enteredEmail) =>
        enteredEmail === "" || z.email().safeParse(enteredEmail).success,
      copy.profile.editProfile.emailInvalid,
    ),
  guardDisplayName: z
    .string()
    .trim()
    .min(1, copy.profile.editProfile.guardDisplayNameRequired)
    .max(
      GUARD_DISPLAY_NAME_MAXIMUM_LENGTH,
      copy.profile.editProfile.guardDisplayNameTooLong,
    ),
});

export type EditProfileFormValues = z.output<typeof editProfileFormSchema>;

/** The fields as saved; the name guards see defaults to the first name. */
export function editProfileDefaults(
  user: ProfileUser | null,
): EditProfileFormValues {
  return {
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    email: user?.email ?? "",
    guardDisplayName: user?.guardDisplayName || user?.firstName || "",
  };
}

/**
 * Only what differs from the saved profile, as `PATCH /auth/me` takes it.
 * An emptied email is sent as `null`, which takes the address off the
 * account; an email that was never set and stays empty is left out.
 */
export function profileChangesFrom(
  formValues: EditProfileFormValues,
  user: ProfileUser | null,
  photoFileId: string | null,
): ProfileChanges {
  const savedValues = editProfileDefaults(user);
  const changes: ProfileChanges = {};
  if (formValues.firstName !== savedValues.firstName) {
    changes.firstName = formValues.firstName;
  }
  if (formValues.lastName !== savedValues.lastName) {
    changes.lastName = formValues.lastName;
  }
  if (formValues.email !== savedValues.email) {
    changes.email = formValues.email === "" ? null : formValues.email;
  }
  if (
    formValues.guardDisplayName !== (user?.guardDisplayName ?? "") &&
    formValues.guardDisplayName !== ""
  ) {
    changes.guardDisplayName = formValues.guardDisplayName;
  }
  if (photoFileId !== null) {
    changes.photoFileId = photoFileId;
  }
  return changes;
}

/** Whether "Save changes" has anything to send. */
export function hasProfileChanges(changes: ProfileChanges): boolean {
  return Object.keys(changes).length > 0;
}
